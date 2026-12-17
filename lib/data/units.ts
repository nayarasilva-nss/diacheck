import "server-only";
import { isGestorProfile } from "@/lib/auth/profile";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { units, jobFunctions } from "@/lib/db/schema";

/** Unidades da empresa. Por padrão só as ativas (para escolher onde registrar algo);
 * `todas: true` inclui as desativadas, para filtros de histórico e para o Gerenciar. */
export async function getUnits(organizationId: number, opcoes: { todas?: boolean } = {}) {
  return db
    .select()
    .from(units)
    .where(and(eq(units.organizationId, organizationId), opcoes.todas ? undefined : eq(units.active, true)))
    .orderBy(desc(units.active), asc(units.name));
}

/** Para filtros de histórico: a unidade desativada segue na lista, marcada. */
export function comRotuloDeAtiva<T extends { name: string; active: boolean }>(lista: T[]): T[] {
  return lista.map((u) => (u.active ? u : { ...u, name: `${u.name} (desativada)` }));
}

export async function getJobFunctions(organizationId: number) {
  return db
    .select()
    .from(jobFunctions)
    .where(eq(jobFunctions.organizationId, organizationId))
    .orderBy(asc(jobFunctions.name));
}

/**
 * Gestor e RH: requestedUnitId as-is (null = todas as unidades) — RH
 * acompanha o preenchimento de checklist de todas as unidades, mesmo
 * padrão de visibilidade cross-unidade que já tem em Anomalias.
 * Gerente/Líder: forced to their own unit; -1 (no matches) if they have none assigned yet.
 */
export function resolveUnitScope(
  viewer: { profile: string; unitId: number | null },
  requestedUnitId: number | null,
): number | null {
  if (isGestorProfile(viewer.profile) || viewer.profile === "rh") return requestedUnitId;
  return viewer.unitId ?? -1;
}
