"use server";

import { MEDIDAS } from "@/lib/medidas";
import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireGestor } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { catalogCategories, catalogItems } from "@/lib/db/schema";

export type ActionState = { error?: string } | undefined;

const UNIT_MEASURES = MEDIDAS; // g e ml não entram mais (lib/medidas.ts)

function revalidateCatalogViews() {
  revalidatePath("/gerenciar");
}

function parseOptionalId(formData: FormData, key: string): number | null {
  const raw = String(formData.get(key) ?? "").trim();
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export async function createCategory(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const gestor = await requireGestor();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) {
    return { error: "Preencha o nome da categoria" };
  }

  const existing = await db
    .select({ id: catalogCategories.id })
    .from(catalogCategories)
    .where(and(eq(catalogCategories.name, name), eq(catalogCategories.organizationId, gestor.organizationId)))
    .limit(1);
  if (existing.length > 0) {
    return { error: "Já existe uma categoria com esse nome" };
  }

  await db.insert(catalogCategories).values({ name, organizationId: gestor.organizationId });
  revalidateCatalogViews();
}

function parseOrderDays(formData: FormData): number[] {
  return formData
    .getAll("orderDays")
    .map((v) => Number(v))
    .filter((v) => Number.isInteger(v) && v >= 0 && v <= 6);
}

export async function updateCategory(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const gestor = await requireGestor();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };

  const id = Number(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim();
  if (!id || !name) {
    return { error: "Preencha o nome da categoria" };
  }

  const [current] = await db
    .select({ organizationId: catalogCategories.organizationId })
    .from(catalogCategories)
    .where(and(eq(catalogCategories.id, id), eq(catalogCategories.organizationId, gestor.organizationId)))
    .limit(1);
  if (!current) return { error: "Categoria não encontrada" };

  const existing = await db
    .select({ id: catalogCategories.id })
    .from(catalogCategories)
    .where(
      and(
        eq(catalogCategories.name, name),
        eq(catalogCategories.organizationId, gestor.organizationId),
        ne(catalogCategories.id, id),
      ),
    )
    .limit(1);
  if (existing.length > 0) {
    return { error: "Já existe uma categoria com esse nome" };
  }

  const orderDays = parseOrderDays(formData);

  await db
    .update(catalogCategories)
    .set({ name, orderDays })
    .where(and(eq(catalogCategories.id, id), eq(catalogCategories.organizationId, gestor.organizationId)));
  revalidateCatalogViews();
}

export async function deleteCategory(formData: FormData) {
  const gestor = await requireGestor();
  const id = Number(formData.get("id"));
  if (!id || !gestor.organizationId) return;
  await db
    .delete(catalogCategories)
    .where(and(eq(catalogCategories.id, id), eq(catalogCategories.organizationId, gestor.organizationId)));
  revalidateCatalogViews();
}

function isValidUnitMeasure(value: string): value is (typeof UNIT_MEASURES)[number] {
  return (UNIT_MEASURES as readonly string[]).includes(value);
}

async function categoriaDaEmpresa(categoryId: number, organizationId: number) {
  const [c] = await db
    .select({ id: catalogCategories.id })
    .from(catalogCategories)
    .where(and(eq(catalogCategories.id, categoryId), eq(catalogCategories.organizationId, organizationId)))
    .limit(1);
  return Boolean(c);
}

export async function createCatalogItem(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const gestor = await requireGestor();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };

  const name = String(formData.get("name") ?? "").trim();
  const unitMeasure = String(formData.get("unitMeasure") ?? "");
  const categoryId = parseOptionalId(formData, "categoryId");

  if (!name || !isValidUnitMeasure(unitMeasure)) {
    return { error: "Preencha o nome e a unidade de medida" };
  }
  if (categoryId && !(await categoriaDaEmpresa(categoryId, gestor.organizationId))) return { error: "Categoria inválida" };

  const existing = await db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(and(eq(catalogItems.name, name), eq(catalogItems.organizationId, gestor.organizationId)))
    .limit(1);
  if (existing.length > 0) {
    return { error: "Já existe um produto com esse nome" };
  }

  await db.insert(catalogItems).values({ name, unitMeasure, categoryId, organizationId: gestor.organizationId });
  revalidateCatalogViews();
}

export async function updateCatalogItem(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const gestor = await requireGestor();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };

  const id = Number(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim();
  const unitMeasure = String(formData.get("unitMeasure") ?? "");
  const categoryId = parseOptionalId(formData, "categoryId");

  if (!id || !name || !isValidUnitMeasure(unitMeasure)) {
    return { error: "Preencha o nome e a unidade de medida" };
  }
  if (categoryId && !(await categoriaDaEmpresa(categoryId, gestor.organizationId!))) return { error: "Categoria inválida" };

  const [current] = await db
    .select({ organizationId: catalogItems.organizationId })
    .from(catalogItems)
    .where(and(eq(catalogItems.id, id), eq(catalogItems.organizationId, gestor.organizationId)))
    .limit(1);
  if (!current) return { error: "Produto não encontrado" };

  const existing = await db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        eq(catalogItems.name, name),
        eq(catalogItems.organizationId, gestor.organizationId),
        ne(catalogItems.id, id),
      ),
    )
    .limit(1);
  if (existing.length > 0) {
    return { error: "Já existe um produto com esse nome" };
  }

  await db
    .update(catalogItems)
    .set({ name, unitMeasure, categoryId })
    .where(and(eq(catalogItems.id, id), eq(catalogItems.organizationId, gestor.organizationId)));
  revalidateCatalogViews();
}

export async function deleteCatalogItem(formData: FormData) {
  const gestor = await requireGestor();
  const id = Number(formData.get("id"));
  if (!id || !gestor.organizationId) return;
  await db
    .delete(catalogItems)
    .where(and(eq(catalogItems.id, id), eq(catalogItems.organizationId, gestor.organizationId)));
  revalidateCatalogViews();
}
