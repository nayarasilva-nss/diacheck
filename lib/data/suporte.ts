import "server-only";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/lib/db";
import { organizations, supportTicketMessages, supportTickets, users } from "@/lib/db/schema";
import { isMaster } from "@/lib/suporte";

type Viewer = { id: number; profile: string };

const solicitante = alias(users, "ticket_solicitante");
const abriu = alias(users, "ticket_abriu");

function base() {
  return db
    .select({
      id: supportTickets.id,
      assunto: supportTickets.assunto,
      categoria: supportTickets.categoria,
      status: supportTickets.status,
      createdAt: supportTickets.createdAt,
      updatedAt: supportTickets.updatedAt,
      userId: supportTickets.userId,
      userName: solicitante.name,
      organizationId: supportTickets.organizationId,
      organizationName: organizations.name,
      openedById: supportTickets.openedById,
      openedByName: abriu.name,
    })
    .from(supportTickets)
    .innerJoin(solicitante, eq(solicitante.id, supportTickets.userId))
    .innerJoin(abriu, eq(abriu.id, supportTickets.openedById))
    .innerJoin(organizations, eq(organizations.id, supportTickets.organizationId));
}

/** Master vê os chamados de todas as empresas; os demais, só os próprios. */
export async function listarTickets(viewer: Viewer) {
  const q = base();
  const rows = await (isMaster(viewer) ? q : q.where(eq(supportTickets.userId, viewer.id))).orderBy(
    desc(supportTickets.updatedAt),
  );
  return rows;
}

/** Quantos chamados ainda pedem atenção: para o master, os não resolvidos
 * de todos; para os demais, nenhum (eles recebem push com a resposta). */
export async function contarTicketsAbertos(viewer: Viewer) {
  if (!isMaster(viewer)) return 0;
  const rows = await db
    .select({ id: supportTickets.id })
    .from(supportTickets)
    .where(ne(supportTickets.status, "resolvido"));
  return rows.length;
}

export async function obterTicket(id: number, viewer: Viewer) {
  const [ticket] = await base()
    .where(eq(supportTickets.id, id))
    .limit(1);
  if (!ticket) return null;
  if (!isMaster(viewer) && ticket.userId !== viewer.id) return null;

  const [extra] = await db
    .select({ descricao: supportTickets.descricao, photoUrl: supportTickets.photoUrl, resolvedAt: supportTickets.resolvedAt })
    .from(supportTickets)
    .where(eq(supportTickets.id, id));

  const mensagens = await db
    .select({
      id: supportTicketMessages.id,
      body: supportTicketMessages.body,
      createdAt: supportTicketMessages.createdAt,
      authorId: supportTicketMessages.authorId,
      authorName: users.name,
      authorProfile: users.profile,
    })
    .from(supportTicketMessages)
    .innerJoin(users, eq(users.id, supportTicketMessages.authorId))
    .where(eq(supportTicketMessages.ticketId, id))
    .orderBy(asc(supportTicketMessages.createdAt), asc(supportTicketMessages.id));

  return { ...ticket, ...extra, mensagens };
}

/** Pessoas de todas as empresas, para o master abrir um chamado em nome de alguém. */
export async function pessoasParaChamado() {
  return db
    .select({ id: users.id, name: users.name, organizationName: organizations.name })
    .from(users)
    .innerJoin(organizations, eq(organizations.id, users.organizationId))
    .where(inArray(users.profile, ["gestor", "gerente", "lider", "rh"]))
    .orderBy(asc(organizations.name), asc(users.name));
}

/** Quem recebe o aviso de chamado novo ou de resposta de usuário. */
export async function idsDosMasters() {
  const rows = await db.select({ id: users.id }).from(users).where(and(eq(users.profile, "master")));
  return rows.map((r) => r.id);
}
