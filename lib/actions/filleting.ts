"use server";

import { and, eq } from "drizzle-orm";
import { vinculosForaDaEmpresa } from "@/lib/auth/org-links";
import { revalidatePath } from "next/cache";
import { getCurrentUser, requireGestor } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { filletingRecords } from "@/lib/db/schema";
import { canSubmitFilleting } from "@/lib/data/filleting";
import { addHistoryEntry } from "@/lib/data/history";
import { resolveEffectiveUnitId } from "@/lib/auth/covering-unit";

export type FilletingFormState = { error?: string } | undefined;

function parseKg(formData: FormData, field: string): number | null {
  const raw = String(formData.get(field) ?? "").trim().replace(",", ".");
  if (!raw) return null;
  const value = Number(raw);
  if (Number.isNaN(value) || value < 0) return null;
  return value;
}

export async function createFilletingRecord(
  _prevState: FilletingFormState,
  formData: FormData,
): Promise<FilletingFormState> {
  const user = await getCurrentUser();

  if (!canSubmitFilleting(user)) {
    return { error: "Você não tem permissão para registrar dados de filetagem" };
  }

  // Unidade efetiva do dia — quem está cobrindo outra unidade registra
  // pra lá. Quem não tem unidade fixa (hoje, Gestor) escolhe na hora,
  // via unitId no formulário (ver units em FiletagemForm).
  let effectiveUnitId = await resolveEffectiveUnitId(user);
  if (!effectiveUnitId) {
    const rawUnitId = Number(formData.get("unitId"));
    if (!rawUnitId) {
      return { error: "Selecione a unidade" };
    }
    effectiveUnitId = rawUnitId;
    // O formulário só oferece unidades da empresa, mas o servidor não confia nisso.
    const foraDaEmpresa = user.organizationId
      ? await vinculosForaDaEmpresa(user.organizationId, { unitId: rawUnitId })
      : "Conta sem empresa associada";
    if (foraDaEmpresa) return { error: foraDaEmpresa };
  }

  const fishType = String(formData.get("fishType") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();
  const responsavel = String(formData.get("responsavel") ?? "").trim();

  if (!fishType) return { error: "Informe o pescado" };
  if (!date) return { error: "Informe a data" };
  if (!responsavel) return { error: "Informe o responsável" };

  const recebidoKg = parseKg(formData, "recebidoKg");
  const fileKg = parseKg(formData, "fileKg");
  const pontaClaraKg = parseKg(formData, "pontaClaraKg");
  const pontaEscuraKg = parseKg(formData, "pontaEscuraKg");
  const pelesKg = parseKg(formData, "pelesKg");
  const raspasKg = parseKg(formData, "raspasKg");

  if (
    recebidoKg === null ||
    fileKg === null ||
    pontaClaraKg === null ||
    pontaEscuraKg === null ||
    pelesKg === null ||
    raspasKg === null
  ) {
    return { error: "Preencha todos os pesos com valores válidos" };
  }

  const usedKg = fileKg + pontaClaraKg + pontaEscuraKg + pelesKg + raspasKg;
  if (usedKg > recebidoKg) {
    return {
      error: "A soma dos pesos não pode ser maior que o peso recebido",
    };
  }

  if (!user.organizationId) return { error: "Conta sem empresa associada" };

  await db.insert(filletingRecords).values({
    organizationId: user.organizationId,
    unitId: effectiveUnitId,
    userId: user.id,
    date,
    responsavel,
    fishType,
    recebidoKg: recebidoKg.toFixed(3),
    fileKg: fileKg.toFixed(3),
    pontaClaraKg: pontaClaraKg.toFixed(3),
    pontaEscuraKg: pontaEscuraKg.toFixed(3),
    pelesKg: pelesKg.toFixed(3),
    raspasKg: raspasKg.toFixed(3),
  });

  await addHistoryEntry(
    user.id,
    `Registro de filetagem de ${fishType} (${recebidoKg.toFixed(3)} kg recebidos)`,
    "completed",
  );

  revalidatePath("/perdas");
}

export async function deleteFilletingRecord(formData: FormData) {
  const gestor = await requireGestor();
  const id = Number(formData.get("id"));
  if (!id || !gestor.organizationId) return;
  await db
    .delete(filletingRecords)
    .where(and(eq(filletingRecords.id, id), eq(filletingRecords.organizationId, gestor.organizationId)));
  revalidatePath("/perdas");
}
