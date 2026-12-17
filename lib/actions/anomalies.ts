"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getCurrentUser, requireGestor } from "@/lib/auth/dal";
import { isGestorProfile } from "@/lib/auth/profile";
import { db } from "@/lib/db";
import { enviarPush, idsDosGestores } from "@/lib/push";
import { anomalies, units } from "@/lib/db/schema";
import { ANOMALY_SETORES, ANOMALY_TYPES } from "@/lib/data/anomalies";
import { addHistoryEntry } from "@/lib/data/history";
import { resolveEffectiveUnitId } from "@/lib/auth/covering-unit";
import { enviarAcompanhamentoPendente, enviarOcorrenciaAoErp, excluirOcorrenciaNoErp } from "@/lib/erp/ocorrencias";
import { cnpjDaUnidade, ligacaoDaEmpresa } from "@/lib/erp/integracao";

export type AnomalyFormState = { error?: string } | undefined;

function getList(formData: FormData, field: string): string[] {
  return formData.getAll(field).map((v) => String(v));
}

async function sendToSpreadsheet(payload: Record<string, string>) {
  const url = process.env.ANOMALY_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    console.error("Falha ao enviar anomalia para a planilha:", error);
  }
}

export type RecordAnomalyInput = {
  unitId: number;
  userId: number;
  date: string;
  relator: string;
  tipos: string[];
  setores: string[];
  colaboradoresEnvolvidos: string;
  oQueAconteceu: string;
  causaPercebida: string;
  consequenciaImediata?: string | null;
  acaoTomada?: string | null;
  sugestaoTratativa?: string | null;
  /** Set only when generating an anomaly automatically from a checklist item. */
  sourceChecklistCompletionId?: number;
};

/**
 * Shared by the manual "Registrar Anomalia" form and the automatic
 * "item marcado não conforme" trigger. When sourceChecklistCompletionId is
 * set, relies on the anomalies_source_completion_idx unique index to skip
 * creating a duplicate if the same completion is resaved.
 */
export async function recordAnomaly(input: RecordAnomalyInput) {
  // O escopo vem SEMPRE do usuário logado (nunca do cliente): a unidade precisa
  // pertencer à empresa do usuário e o relator é o usuário da sessão.
  const user = await getCurrentUser();
  if (!user.organizationId || input.userId !== user.id) return;

  const [unit] = await db
    .select({ organizationId: units.organizationId })
    .from(units)
    .where(eq(units.id, input.unitId))
    .limit(1);
  if (!unit || unit.organizationId !== user.organizationId) return;

  const inserted = await db
    .insert(anomalies)
    .values({
      organizationId: unit.organizationId,
      unitId: input.unitId,
      userId: user.id,
      date: input.date,
      relator: input.relator,
      tipos: input.tipos,
      setores: input.setores,
      colaboradoresEnvolvidos: input.colaboradoresEnvolvidos,
      oQueAconteceu: input.oQueAconteceu,
      causaPercebida: input.causaPercebida,
      consequenciaImediata: input.consequenciaImediata ?? null,
      acaoTomada: input.acaoTomada ?? null,
      sugestaoTratativa: input.sugestaoTratativa ?? null,
      sourceChecklistCompletionId: input.sourceChecklistCompletionId ?? null,
    })
    .onConflictDoNothing({ target: anomalies.sourceChecklistCompletionId })
    .returning({ id: anomalies.id });

  if (inserted.length === 0) return;

  // vira ocorrência no acompanhamento da semana do ERP (e leva o que tinha ficado para trás)
  const novaId = inserted[0]!.id;
  after(async () => {
    const alvos = await idsDosGestores(unit.organizationId, input.userId);
    await enviarPush(alvos, {
      titulo: "Nova anomalia registrada",
      corpo: `${input.relator}: ${input.tipos.join(", ")}`,
      url: "/anomalias",
      tag: `anomalia-${novaId}`,
    });
    await enviarOcorrenciaAoErp(novaId);
    await enviarAcompanhamentoPendente(unit.organizationId, 20);
  });

  await addHistoryEntry(
    input.userId,
    `Registro de anomalia: ${input.tipos.join(", ")}`,
    "completed",
  );

  await sendToSpreadsheet({
    data: input.date,
    relator: input.relator,
    tipos: input.tipos.join(", "),
    setores: input.setores.join(", "),
    colaboradoresEnvolvidos: input.colaboradoresEnvolvidos,
    oQueAconteceu: input.oQueAconteceu,
    causaPercebida: input.causaPercebida,
    consequenciaImediata: input.consequenciaImediata ?? "",
    acaoTomada: input.acaoTomada ?? "",
    sugestaoTratativa: input.sugestaoTratativa ?? "",
  });

  revalidatePath("/anomalias");
}

export async function createAnomaly(
  _prevState: AnomalyFormState,
  formData: FormData,
): Promise<AnomalyFormState> {
  const user = await getCurrentUser();
  // Unidade efetiva do dia — quem está cobrindo outra unidade registra
  // pra lá. Quem não tem unidade fixa (hoje, Gestor) escolhe na hora,
  // via unitId no formulário (ver units em AnomaliaForm/AnomaliasBoard).
  let effectiveUnitId = await resolveEffectiveUnitId(user);
  if (!effectiveUnitId) {
    const rawUnitId = Number(formData.get("unitId"));
    if (!rawUnitId) {
      return { error: "Selecione a unidade" };
    }
    effectiveUnitId = rawUnitId;
  }

  const date = String(formData.get("date") ?? "").trim();
  const relator = String(formData.get("relator") ?? "").trim();
  const tipos = getList(formData, "tipos").filter((t) =>
    (ANOMALY_TYPES as readonly string[]).includes(t),
  );
  const setores = getList(formData, "setores").filter((s) =>
    (ANOMALY_SETORES as readonly string[]).includes(s),
  );
  const colaboradoresEnvolvidos = String(
    formData.get("colaboradoresEnvolvidos") ?? "",
  ).trim();
  const oQueAconteceu = String(formData.get("oQueAconteceu") ?? "").trim();
  const causaPercebida = String(formData.get("causaPercebida") ?? "").trim();
  const consequenciaImediata =
    String(formData.get("consequenciaImediata") ?? "").trim() || null;
  const acaoTomada = String(formData.get("acaoTomada") ?? "").trim() || null;
  const sugestaoTratativa =
    String(formData.get("sugestaoTratativa") ?? "").trim() || null;

  if (!date) return { error: "Informe a data" };
  if (!relator) return { error: "Informe quem está relatando" };
  if (tipos.length === 0) return { error: "Selecione ao menos um tipo de anomalia" };
  if (setores.length === 0) return { error: "Selecione ao menos um setor envolvido" };
  if (!colaboradoresEnvolvidos) {
    return { error: "Informe os colaboradores envolvidos" };
  }
  if (!oQueAconteceu) return { error: "Descreva o que aconteceu" };
  if (!causaPercebida) return { error: "Descreva a causa percebida" };

  await recordAnomaly({
    unitId: effectiveUnitId,
    userId: user.id,
    date,
    relator,
    tipos,
    setores,
    colaboradoresEnvolvidos,
    oQueAconteceu,
    causaPercebida,
    consequenciaImediata,
    acaoTomada,
    sugestaoTratativa,
  });
}

export async function deleteAnomaly(formData: FormData) {
  const gestor = await requireGestor();
  const id = Number(formData.get("id"));
  if (!id || !gestor.organizationId) return;
  const [apagada] = await db
    .delete(anomalies)
    .where(and(eq(anomalies.id, id), eq(anomalies.organizationId, gestor.organizationId)))
    .returning({ unitId: anomalies.unitId });
  // a chave da loja da anomalia (o ERP só deixa cada loja apagar o que é dela)
  if (apagada) after(async () => excluirOcorrenciaNoErp(id, await ligacaoDaEmpresa(gestor.organizationId, await cnpjDaUnidade(apagada.unitId))));
  revalidatePath("/anomalias");
}

export async function markAnomalyTreated(formData: FormData) {
  const user = await getCurrentUser();
  const id = Number(formData.get("id"));
  if (!id || !user.organizationId) return;
  // Só quem enxerga a anomalia pode tratá-la: gestor e RH (todas), gerente (da sua
  // unidade) e quem a registrou. Antes, qualquer pessoa da empresa com o número servia.
  const [alvo] = await db
    .select({ unitId: anomalies.unitId, userId: anomalies.userId })
    .from(anomalies)
    .where(and(eq(anomalies.id, id), eq(anomalies.organizationId, user.organizationId)))
    .limit(1);
  if (!alvo) return;
  const pode =
    isGestorProfile(user.profile) ||
    user.profile === "rh" ||
    alvo.userId === user.id ||
    (user.profile === "gerente" && user.unitId !== null && alvo.unitId === user.unitId);
  if (!pode) return;
  await db
    .update(anomalies)
    .set({ status: "tratada", erpEnviadaEm: null })
    .where(and(eq(anomalies.id, id), eq(anomalies.organizationId, user.organizationId)));
  after(() => enviarOcorrenciaAoErp(id));
  revalidatePath("/anomalias");
}
