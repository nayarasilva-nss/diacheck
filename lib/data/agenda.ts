import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { agendaEventos, agendaPessoas, units, users } from "@/lib/db/schema";
import { aconteceEm, podeVer, somarDias } from "@/lib/agenda";
import { isGestorProfile } from "@/lib/auth/profile";

export type EventoAgenda = typeof agendaEventos.$inferSelect & {
  pessoas: number[];
  nomes: string[];
  unidade: string | null;
  criador: string;
};

/** Todos os compromissos da empresa, com participantes. São poucos: filtra em memória. */
export async function eventosDaEmpresa(organizationId: number): Promise<EventoAgenda[]> {
  const eventos = await db
    .select({ e: agendaEventos, unidade: units.name, criador: users.name })
    .from(agendaEventos)
    .innerJoin(users, eq(users.id, agendaEventos.createdById))
    .leftJoin(units, eq(units.id, agendaEventos.unitId))
    .where(eq(agendaEventos.organizationId, organizationId))
    .orderBy(asc(agendaEventos.hora), asc(agendaEventos.id));
  if (eventos.length === 0) return [];
  const pessoas = await db
    .select({ eventoId: agendaPessoas.eventoId, userId: agendaPessoas.userId, nome: users.name })
    .from(agendaPessoas)
    .innerJoin(users, eq(users.id, agendaPessoas.userId))
    .where(inArray(agendaPessoas.eventoId, eventos.map((x) => x.e.id)))
    .orderBy(asc(users.name));
  return eventos.map(({ e, unidade, criador }) => {
    const dele = pessoas.filter((p) => p.eventoId === e.id);
    return { ...e, unidade, criador, pessoas: dele.map((p) => p.userId), nomes: dele.map((p) => p.nome) };
  });
}

export async function agendaVisivel(user: { id: number; profile: string; unitId: number | null; organizationId: number | null }) {
  if (!user.organizationId) return [];
  return (await eventosDaEmpresa(user.organizationId)).filter((e) => podeVer(e, user));
}

/** As ocorrências entre duas datas, em ordem de dia e hora (sem hora vem primeiro). */
export function ocorrencias(eventos: EventoAgenda[], de: string, ate: string) {
  const lista: { dia: string; evento: EventoAgenda }[] = [];
  for (let dia = de; dia <= ate; dia = somarDias(dia, 1)) {
    const doDia = eventos.filter((e) => aconteceEm(e, dia)).sort((a, b) => (a.hora ?? "").localeCompare(b.hora ?? ""));
    for (const evento of doDia) lista.push({ dia, evento });
  }
  return lista;
}

/** Quem esta pessoa pode convidar e para quais unidades pode marcar. */
export async function opcoesDaAgenda(user: { id: number; profile: string; unitId: number | null; organizationId: number | null }) {
  const orgId = user.organizationId!;
  const [todas, unidades] = await Promise.all([
    db.select({ id: users.id, name: users.name, unitId: users.unitId, profile: users.profile }).from(users).where(eq(users.organizationId, orgId)).orderBy(asc(users.name)),
    db.select({ id: units.id, name: units.name }).from(units).where(and(eq(units.organizationId, orgId))).orderBy(asc(units.name)),
  ]);
  if (isGestorProfile(user.profile)) return { pessoas: todas, unidades };
  // Gerente: a equipe da própria unidade e os gestores.
  return {
    pessoas: todas.filter((p) => (user.unitId !== null && p.unitId === user.unitId) || isGestorProfile(p.profile)),
    unidades: unidades.filter((u) => u.id === user.unitId),
  };
}
