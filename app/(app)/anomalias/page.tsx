import { getCurrentUser } from "@/lib/auth/dal";
import { isGestorProfile } from "@/lib/auth/profile";
import { resolveEffectiveUnitId } from "@/lib/auth/covering-unit";
import {
  getAnomaliesByScope,
  resolveAnomalyScope,
} from "@/lib/data/anomalies";
import { comRotuloDeAtiva, getUnits } from "@/lib/data/units";
import { daysAgoISO } from "@/lib/date-utils";
import { AnomaliasBoard } from "./AnomaliasBoard";

export default async function AnomaliasPage({
  searchParams,
}: {
  searchParams: Promise<{
    unit?: string;
    tipo?: string;
    setor?: string;
    dias?: string;
  }>;
}) {
  const user = await getCurrentUser();
  const isGestor = isGestorProfile(user.profile);
  const isRh = user.profile === "rh";
  const canViewAllUnits = isGestor || isRh;
  const { unit: rawUnit, tipo, setor, dias } = await searchParams;
  const requestedUnitId = rawUnit ? Number(rawUnit) : null;

  const scope = resolveAnomalyScope(user, requestedUnitId);

  const sinceDate = dias ? daysAgoISO(Number(dias)) : null;
  const effectiveUnitId = await resolveEffectiveUnitId(user);
  // Quem não tem unidade fixa hoje (Gestor sem "Unidade de hoje")
  // escolhe a unidade dentro do formulário ao registrar.
  const needsUnitPicker = !isRh && !effectiveUnitId;

  const [records, units] = await Promise.all([
    getAnomaliesByScope(scope, user.organizationId!, { tipo, setor, sinceDate }),
    canViewAllUnits || needsUnitPicker ? getUnits(user.organizationId!, { todas: true }) : Promise.resolve([]),
  ]);

  return (
    <AnomaliasBoard
      records={records}
      units={comRotuloDeAtiva(units)}
      canViewAllUnits={canViewAllUnits}
      requestedUnitId={requestedUnitId}
      tipo={tipo ?? null}
      setor={setor ?? null}
      dias={dias ?? null}
      canCreate={!isRh}
      canDelete={isGestor}
      defaultRelator={user.name}
      unitPickerOptions={needsUnitPicker ? units.filter((u) => u.active) : []}
    />
  );
}
