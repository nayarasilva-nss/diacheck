"use server";

import { and, eq, inArray, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { agendaEventos, agendaPessoas, users } from "@/lib/db/schema";
import { alcancesPermitidos, podeMexer, type Alcance } from "@/lib/agenda";
import { opcoesDaAgenda } from "@/lib/data/agenda";
import { enviarPush } from "@/lib/push";

export type AgendaState = { error?: string; ok?: boolean } | undefined;

function revalidar() {
  revalidatePath("/agenda");
  revalidatePath("/hoje");
}

async function meuEvento(id: number) {
  const user = await getCurrentUser();
  if (!user.organizationId || !id) return null;
  const [e] = await db.select().from(agendaEventos).where(and(eq(agendaEventos.id, id), eq(agendaEventos.organizationId, user.organizationId))).limit(1);
  return e && podeMexer({ ...e, pessoas: [] }, user) ? e : null;
}

/** Cria ou edita (quando vem `id`) um compromisso. */
export async function salvarCompromisso(_prev: AgendaState, formData: FormData): Promise<AgendaState> {
  const user = await getCurrentUser();
  if (!user.organizationId) return { error: "Conta sem empresa associada" };

  const id = Number(formData.get("id")) || 0;
  const titulo = String(formData.get("titulo") ?? "").trim().slice(0, 160);
  const date = String(formData.get("date") ?? "");
  const horaRaw = String(formData.get("hora") ?? "");
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/.test(horaRaw) ? horaRaw : null;
  const local = String(formData.get("local") ?? "").trim().slice(0, 160);
  const detalhe = String(formData.get("detalhe") ?? "").trim().slice(0, 2000);
  const repeteRaw = String(formData.get("repete") ?? "nao");
  const repete = ["semanal", "mensal"].includes(repeteRaw) ? repeteRaw : "nao";
  const alcance = String(formData.get("alcance") ?? "eu") as Alcance;

  if (!titulo) return { error: "Diga o que é o compromisso." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Informe a data." };
  if (!alcancesPermitidos(user.profile).includes(alcance)) return { error: "Você não pode marcar para esse público." };

  const opcoes = alcance === "eu" || alcance === "todos" ? null : await opcoesDaAgenda(user);
  let unitId: number | null = null;
  let pessoas: number[] = [];
  if (alcance === "unidade") {
    unitId = Number(formData.get("unitId")) || null;
    if (!unitId || !opcoes!.unidades.some((u) => u.id === unitId)) return { error: "Escolha a unidade." };
  }
  if (alcance === "pessoas") {
    const permitidas = new Set(opcoes!.pessoas.map((p) => p.id));
    pessoas = [...new Set(formData.getAll("pessoas").map(Number))].filter((p) => permitidas.has(p));
    if (pessoas.length === 0) return { error: "Escolha pelo menos uma pessoa." };
  }

  const dados = { titulo, date, hora, local, detalhe, repete, alcance, unitId };
  let eventoId = id;
  if (id) {
    if (!(await meuEvento(id))) return { error: "Você não pode editar esse compromisso." };
    await db.update(agendaEventos).set(dados).where(eq(agendaEventos.id, id));
    await db.delete(agendaPessoas).where(eq(agendaPessoas.eventoId, id));
  } else {
    const [novo] = await db.insert(agendaEventos).values({ ...dados, organizationId: user.organizationId, createdById: user.id }).returning({ id: agendaEventos.id });
    eventoId = novo.id;
  }
  if (pessoas.length > 0) await db.insert(agendaPessoas).values(pessoas.map((userId) => ({ eventoId, userId })));

  // Avisa quem participa.
  if (alcance !== "eu") {
    let destino = pessoas;
    if (alcance !== "pessoas") {
      const filtro = alcance === "unidade" ? and(eq(users.organizationId, user.organizationId), or(eq(users.unitId, unitId!), inArray(users.profile, ["gestor"]))) : eq(users.organizationId, user.organizationId);
      destino = (await db.select({ id: users.id }).from(users).where(filtro)).map((u) => u.id);
    }
    const quando = `${date.split("-").reverse().join("/")}${hora ? ` às ${hora}` : ""}`;
    await enviarPush(destino.filter((d) => d !== user.id), {
      titulo: id ? `Compromisso alterado: ${titulo}` : `Novo compromisso: ${titulo}`,
      corpo: `${quando}${local ? ` · ${local}` : ""}`,
      url: `/agenda?dia=${date}`,
      tag: `agenda-${eventoId}`,
    });
  }

  revalidar();
  return { ok: true };
}

export async function excluirCompromisso(formData: FormData) {
  const e = await meuEvento(Number(formData.get("id")));
  if (!e) return;
  await db.delete(agendaEventos).where(eq(agendaEventos.id, e.id));
  revalidar();
}
