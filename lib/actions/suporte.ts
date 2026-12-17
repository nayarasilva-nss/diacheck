"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { supportTicketMessages, supportTickets, users } from "@/lib/db/schema";
import { enviarPush } from "@/lib/push";
import { arquivoDaEmpresa } from "@/lib/arquivos";
import { idsDosMasters } from "@/lib/data/suporte";
import { CATEGORIAS, STATUS_LABEL, isMaster } from "@/lib/suporte";

export type SuporteState = { error?: string; ok?: boolean; id?: number } | undefined;

function revalidar(id?: number) {
  revalidatePath("/suporte");
  if (id) revalidatePath(`/suporte/${id}`);
}

function resumo(texto: string, max = 120) {
  const t = texto.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Abre um chamado. O próprio usuário abre para si; o master pode abrir em nome de outra pessoa. */
export async function criarTicket(_prev: SuporteState, formData: FormData): Promise<SuporteState> {
  const user = await getCurrentUser();

  const assunto = String(formData.get("assunto") ?? "").trim();
  const descricao = String(formData.get("descricao") ?? "").trim();
  const categoriaRaw = String(formData.get("categoria") ?? "outro");
  const categoria = categoriaRaw in CATEGORIAS ? categoriaRaw : "outro";
  const photoUrl = String(formData.get("photoUrl") ?? "").trim() || null;
  const emNomeDe = Number(formData.get("emNomeDe")) || 0;

  if (!assunto) return { error: "Diga em poucas palavras qual é o assunto." };
  if (assunto.length > 160) return { error: "O assunto está grande demais. Use até 160 letras." };
  if (descricao.length < 10) return { error: "Conte um pouco mais: o que aconteceu, em qual tela e o que você esperava." };
  // A foto tem de ser do armazenamento do DiaCheck, na pasta da empresa de quem a enviou.
  if (photoUrl && !(user.organizationId && arquivoDaEmpresa(photoUrl, user.organizationId))) return { error: "Foto inválida. Tente anexar de novo." };

  let alvoId = user.id;
  let orgId = user.organizationId;
  if (emNomeDe && emNomeDe !== user.id) {
    if (!isMaster(user)) return { error: "Só o master abre chamado em nome de outra pessoa." };
    const [alvo] = await db
      .select({ id: users.id, organizationId: users.organizationId })
      .from(users)
      .where(eq(users.id, emNomeDe))
      .limit(1);
    if (!alvo?.organizationId) return { error: "Pessoa não encontrada." };
    alvoId = alvo.id;
    orgId = alvo.organizationId;
  }
  if (!orgId) return { error: "Seu usuário não está vinculado a uma empresa." };

  const [ticket] = await db
    .insert(supportTickets)
    .values({ organizationId: orgId, userId: alvoId, openedById: user.id, categoria, assunto, descricao, photoUrl })
    .returning({ id: supportTickets.id });

  if (alvoId === user.id) {
    // O usuário abriu: avisa o master.
    const masters = (await idsDosMasters()).filter((id) => id !== user.id);
    await enviarPush(masters, {
      titulo: `Novo chamado: ${assunto}`,
      corpo: `${user.name}${user.organizationName ? ` (${user.organizationName})` : ""}: ${resumo(descricao)}`,
      url: `/suporte/${ticket.id}`,
      tag: `ticket-${ticket.id}`,
    });
  } else {
    // O master abriu em nome de alguém: avisa a pessoa.
    await enviarPush([alvoId], {
      titulo: "Abrimos um chamado de suporte para você",
      corpo: assunto,
      url: `/suporte/${ticket.id}`,
      tag: `ticket-${ticket.id}`,
    });
  }

  revalidar(ticket.id);
  return { ok: true, id: ticket.id };
}

/** Responde no chamado. Resposta do usuário reabre um chamado resolvido; resposta do master tira de "aberto". */
export async function responderTicket(_prev: SuporteState, formData: FormData): Promise<SuporteState> {
  const user = await getCurrentUser();
  const ticketId = Number(formData.get("ticketId"));
  const body = String(formData.get("body") ?? "").trim();
  if (!ticketId) return { error: "Chamado não encontrado." };
  if (!body) return { error: "Escreva a mensagem." };

  const [ticket] = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId)).limit(1);
  if (!ticket) return { error: "Chamado não encontrado." };
  const master = isMaster(user);
  if (!master && ticket.userId !== user.id) return { error: "Sem permissão." };

  await db.insert(supportTicketMessages).values({ ticketId, authorId: user.id, body });

  const novoStatus = master
    ? ticket.status === "aberto"
      ? "em-andamento"
      : ticket.status
    : ticket.status === "resolvido"
      ? "aberto"
      : ticket.status;
  await db
    .update(supportTickets)
    .set({
      updatedAt: new Date(),
      status: novoStatus,
      resolvedAt: novoStatus === "resolvido" ? ticket.resolvedAt : null,
    })
    .where(eq(supportTickets.id, ticketId));

  if (master) {
    if (ticket.userId !== user.id) {
      await enviarPush([ticket.userId], {
        titulo: `Resposta no chamado: ${ticket.assunto}`,
        corpo: resumo(body),
        url: `/suporte/${ticketId}`,
        tag: `ticket-${ticketId}`,
      });
    }
  } else {
    const masters = (await idsDosMasters()).filter((id) => id !== user.id);
    await enviarPush(masters, {
      titulo: `${user.name} respondeu: ${ticket.assunto}`,
      corpo: resumo(body),
      url: `/suporte/${ticketId}`,
      tag: `ticket-${ticketId}`,
    });
  }

  revalidar(ticketId);
  return { ok: true };
}

/** Muda a situação do chamado (só o master). */
export async function mudarStatusTicket(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!isMaster(user)) return;
  const ticketId = Number(formData.get("ticketId"));
  const status = String(formData.get("status") ?? "");
  if (!ticketId || !(status in STATUS_LABEL)) return;

  const [ticket] = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId)).limit(1);
  if (!ticket || ticket.status === status) return;

  await db
    .update(supportTickets)
    .set({
      status: status as "aberto" | "em-andamento" | "resolvido",
      updatedAt: new Date(),
      resolvedAt: status === "resolvido" ? new Date() : null,
    })
    .where(and(eq(supportTickets.id, ticketId)));

  if (status === "resolvido" && ticket.userId !== user.id) {
    await enviarPush([ticket.userId], {
      titulo: "Chamado resolvido",
      corpo: ticket.assunto,
      url: `/suporte/${ticketId}`,
      tag: `ticket-${ticketId}`,
    });
  }
  revalidar(ticketId);
}
