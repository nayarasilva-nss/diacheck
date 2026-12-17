import { carregarEscala } from "@/lib/data/escala";
import "server-only";
import { and, eq, gte, inArray, isNotNull, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { modelosExtrasDe, tarefasDoColaborador, tarefasEscondidasDe } from "@/lib/data/personalizacao";
import { checklistCompletions, checklistTypeItems, checklistTypes, units, users } from "@/lib/db/schema";
import { daysBeforeISO } from "@/lib/date-utils";
import { deadlineMinutes, effortScore, minutesIntoChecklistDay, punctualityScore, qualityScore, type ScoreItem } from "@/lib/checklist-scoring";
import { checklistDayForInstant, checklistDayISO } from "@/lib/date-utils";
import { entraNaConta, unidadeDoChecklist } from "@/lib/indicadores";

export type RankingRow = {
  userId: number;
  name: string;
  unitName: string | null;
  expected: number;
  concluded: number;
  completionRate: number;
  punctuality: number | null;
  effort: number | null;
  quality: number | null;
  overall: number | null;
};

export type DayPoint = {
  date: string;
  expected: number;
  concluded: number;
  completionRate: number | null;
  punctuality: number | null;
  effort: number | null;
  quality: number | null;
};

const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
};

function eachDay(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = daysBeforeISO(d, -1)) out.push(d);
  return out;
}

/**
 * "Agendado" = cada checklist diário que uma pessoa (Gerente/Líder com
 * unidade) deveria fazer em cada dia do período — mesma regra de
 * visibilidade da tela de Checklists (modelo atribuído a ela, ou da função
 * dela, ou geral). Não há agenda por horário: o dia inteiro é a janela.
 * Checklists semanais ficam de fora.
 */
type Inst = { modeloAtivo: boolean; userId: number; userName: string; unitId: number | null; unitName: string | null; typeName: string; deadlineTime: string | null; answered: number; total: number; date: string; state: "none" | "partial" | "done"; p: number | null; e: number | null; q: number | null };

async function loadInstances(organizationId: number, from: string, to: string, unitId: number | null, jobFunctionId: number | null = null) {
  const people = await db
    .select({ id: users.id, name: users.name, unitId: users.unitId, unitName: units.name, jobFunctionId: users.jobFunctionId, folgaDias: users.folgaDias, obrigatorio: users.checklistObrigatorio, createdAt: users.createdAt })
    .from(users)
    .leftJoin(units, eq(units.id, users.unitId))
    .where(
      and(
        eq(users.organizationId, organizationId),
        inArray(users.profile, ["gerente", "lider"]),
        isNotNull(users.unitId),
        jobFunctionId ? eq(users.jobFunctionId, jobFunctionId) : undefined,
      ),
    );
  // O filtro por unidade vale para onde o checklist aconteceu (abaixo), não para o cadastro de hoje.
  const nomesDasUnidades = new Map((await db.select({ id: units.id, name: units.name }).from(units).where(eq(units.organizationId, organizationId))).map((u) => [u.id, u.name]));

  const types = await db
    .select({ id: checklistTypes.id, name: checklistTypes.name, jobFunctionId: checklistTypes.jobFunctionId, assignedUserId: checklistTypes.assignedUserId, deadlineTime: checklistTypes.deadlineTime, active: checklistTypes.active, createdAt: checklistTypes.createdAt })
    .from(checklistTypes)
    .where(and(eq(checklistTypes.organizationId, organizationId), eq(checklistTypes.type, "daily")));
  const items = types.length
    ? await db
        .select({ id: checklistTypeItems.id, checklistTypeId: checklistTypeItems.checklistTypeId, requiresPhoto: checklistTypeItems.requiresPhoto, ownerUserId: checklistTypeItems.ownerUserId })
        .from(checklistTypeItems)
        .where(inArray(checklistTypeItems.checklistTypeId, types.map((t) => t.id)))
    : [];
  const itemsByType = new Map<number, typeof items>();
  for (const it of items) itemsByType.set(it.checklistTypeId, [...(itemsByType.get(it.checklistTypeId) ?? []), it]);
  const peopleIds = people.map((p) => p.id);
  const extrasPorPessoa = await modelosExtrasDe(peopleIds);
  const escondidasPorPessoa = await tarefasEscondidasDe(peopleIds);

  const rows = people.length
    ? await db
        .select()
        .from(checklistCompletions)
        .where(and(inArray(checklistCompletions.userId, people.map((p) => p.id)), gte(checklistCompletions.date, from), lte(checklistCompletions.date, to)))
    : [];
  const byKey = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = `${r.checklistTypeId}|${r.userId}|${r.date}`;
    byKey.set(k, [...(byKey.get(k) ?? []), r]);
  }

  const days = eachDay(from, to);
  const escala = await carregarEscala(organizationId, people.map((p) => p.id), from, to);
  const insts: Inst[] = [];
  for (const p of people) {
    const pessoaDesde = checklistDayForInstant(p.createdAt);
    for (const t of types) {
      const visible = extrasPorPessoa.get(p.id)?.has(t.id) || (t.assignedUserId !== null ? t.assignedUserId === p.id : t.jobFunctionId === null || t.jobFunctionId === p.jobFunctionId);
      const typeItems = tarefasDoColaborador(itemsByType.get(t.id) ?? [], p.id, escondidasPorPessoa.get(p.id));
      if (!visible || typeItems.length === 0) continue;
      const modeloDesde = checklistDayForInstant(t.createdAt);
      for (const date of days) {
        if (escala.deFolga(p.id, p.folgaDias, date)) continue; // dia de folga: não era esperado
        const answered = byKey.get(`${t.id}|${p.id}|${date}`) ?? [];
        const respondidas = answered.filter((a) => a.status !== "pending");
        const scoreItems: ScoreItem[] = typeItems.map((it) => {
          const c = answered.find((a) => a.itemId === it.id && a.status !== "pending");
          return { status: c?.status ?? "pending", justification: c?.justification ?? null, photoUrl: c?.photoUrl ?? null, requiresPhoto: it.requiresPhoto, completedAt: c?.completedAt ?? null };
        });
        if (!entraNaConta({
          date, pessoaDesde, modeloDesde, modeloAtivo: t.active,
          respondeuAlgo: respondidas.length > 0,
          tudoNaoSeAplica: scoreItems.length > 0 && scoreItems.every((i) => i.status === "nao-se-aplica"),
        })) continue;
        const n = scoreItems.filter((i) => i.status !== "pending").length;
        const state = n === 0 ? "none" : n < scoreItems.length ? "partial" : "done";
        // sem checklist obrigatório: só conta se a pessoa de fato começou (ex.: cobrindo alguém)
        if (!p.obrigatorio && state === "none") continue;
        const unidadeId = unidadeDoChecklist(respondidas, p.unitId);
        if (unitId && unidadeId !== unitId) continue;
        insts.push({
          modeloAtivo: t.active,
          userId: p.id,
          userName: p.name,
          unitId: unidadeId,
          unitName: (unidadeId ? nomesDasUnidades.get(unidadeId) : null) ?? p.unitName,
          typeName: t.name,
          deadlineTime: t.deadlineTime,
          answered: n,
          total: scoreItems.length,
          date,
          state,
          p: state === "done" ? punctualityScore(scoreItems, t.deadlineTime) : null,
          e: state === "none" ? null : effortScore(scoreItems),
          q: state === "none" ? null : qualityScore(scoreItems),
        });
      }
    }
  }

  return insts;
}

export async function getPainelGestor(organizationId: number, from: string, to: string, unitId: number | null, jobFunctionId: number | null = null) {
  const insts = await loadInstances(organizationId, from, to, unitId, jobFunctionId);
  const days = eachDay(from, to);
  const people = [...new Map(insts.map((i) => [i.userId, { id: i.userId, name: i.userName, unitName: i.unitName }])).values()];

  const count = (s: Inst["state"]) => insts.filter((i) => i.state === s).length;
  const totals = {
    scheduled: insts.length,
    notStarted: count("none"),
    startedNotFinished: count("partial"),
    concluded: count("done"),
    completionRate: insts.length ? Math.round((count("done") / insts.length) * 100) : null,
  };

  const ranking: RankingRow[] = people
    .map((p) => {
      const mine = insts.filter((i) => i.userId === p.id);
      const concluded = mine.filter((i) => i.state === "done").length;
      const punctuality = avg(mine.map((i) => i.p));
      const effort = avg(mine.map((i) => i.e));
      const quality = avg(mine.map((i) => i.q));
      return {
        userId: p.id,
        name: p.name,
        unitName: p.unitName,
        expected: mine.length,
        concluded,
        completionRate: mine.length ? Math.round((concluded / mine.length) * 100) : 0,
        punctuality,
        effort,
        quality,
        overall: avg([punctuality, effort, quality]),
      };
    })
    .filter((r) => r.expected > 0)
    .sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1) || b.completionRate - a.completionRate);

  const evolution: DayPoint[] = days.map((date) => {
    const d = insts.filter((i) => i.date === date);
    const concluded = d.filter((i) => i.state === "done").length;
    return {
      date,
      expected: d.length,
      concluded,
      completionRate: d.length ? Math.round((concluded / d.length) * 100) : null,
      punctuality: avg(d.map((i) => i.p)),
      effort: avg(d.map((i) => i.e)),
      quality: avg(d.map((i) => i.q)),
    };
  });

  // A mesma leitura, por unidade: qual loja está deixando escapar. É o que
  // o dono compara (e o que um cliente de outro nicho entende sem ajuda).
  const unidades = [...new Map(insts.filter((i) => i.unitId).map((i) => [i.unitId!, i.unitName ?? ""])).entries()]
    .map(([unitId, unitName]) => {
      const mine = insts.filter((i) => i.unitId === unitId);
      const concluded = mine.filter((i) => i.state === "done").length;
      return {
        unitId,
        unitName,
        expected: mine.length,
        concluded,
        completionRate: mine.length ? Math.round((concluded / mine.length) * 100) : 0,
        punctuality: avg(mine.map((i) => i.p)),
      };
    })
    .filter((r) => r.expected > 0)
    .sort((a, b) => a.completionRate - b.completionRate); // pior primeiro: é o que pede atenção

  return { totals, ranking, evolution, unidades };
}

export type Atraso = { typeName: string; userName: string; unitName: string | null; deadlineTime: string; answered: number; total: number; minutesLate: number };

/** Checklists diários de hoje cujo horário-limite já passou e que não foram
 * concluídos (não iniciados ou pela metade), do mais atrasado ao menos. */
export async function getAtrasosHoje(organizationId: number, unitId: number | null): Promise<Atraso[]> {
  const today = checklistDayISO();
  const insts = await loadInstances(organizationId, today, today, unitId, null);
  const nowMin = minutesIntoChecklistDay(new Date());
  return insts
    .filter((i) => i.modeloAtivo && i.state !== "done" && i.deadlineTime && deadlineMinutes(i.deadlineTime) < nowMin)
    .map((i) => ({
      typeName: i.typeName,
      userName: i.userName,
      unitName: i.unitName,
      deadlineTime: i.deadlineTime!,
      answered: i.answered,
      total: i.total,
      minutesLate: nowMin - deadlineMinutes(i.deadlineTime!),
    }))
    .sort((a, b) => b.minutesLate - a.minutesLate);
}

export type PendenciaDoDia = { userId: number; typeName: string; deadlineTime: string; minutosParaPrazo: number; date: string };

/** Checklists de hoje ainda não concluídos que têm horário-limite, com quantos
 * minutos faltam (negativo = já passou). Base dos lembretes por push. */
export async function getPendenciasDoDia(organizationId: number): Promise<PendenciaDoDia[]> {
  const today = checklistDayISO();
  const insts = await loadInstances(organizationId, today, today, null, null);
  const nowMin = minutesIntoChecklistDay(new Date());
  return insts
    .filter((i) => i.modeloAtivo && i.state !== "done" && i.deadlineTime)
    .map((i) => ({ userId: i.userId, typeName: i.typeName, deadlineTime: i.deadlineTime!, minutosParaPrazo: deadlineMinutes(i.deadlineTime!) - nowMin, date: i.date }));
}

/** Por dia: quantos checklists a pessoa tinha de fazer e quantos concluiu. */
export async function getDiasDaPessoa(organizationId: number, userId: number, unitId: number | null, from: string, to: string) {
  const insts = (await loadInstances(organizationId, from, to, unitId, null)).filter((i) => i.userId === userId);
  const porDia = new Map<string, { esperados: number; feitos: number }>();
  for (const i of insts) {
    const d = porDia.get(i.date) ?? { esperados: 0, feitos: 0 };
    d.esperados++;
    if (i.state === "done") d.feitos++;
    porDia.set(i.date, d);
  }
  return porDia;
}
