"use server";

import { and, eq, gt, isNull } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireGestor } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { redefinicoesSenha, users } from "@/lib/db/schema";
import { clientKey, rateLimit, zerarLimite } from "@/lib/auth/rate-limit";
import { codigoComFormatoValido, novoCodigo, resumoDoCodigo, VALIDADE_LINK_MS } from "@/lib/auth/redefinicao";
import { validarSenha } from "@/lib/auth/senha";

export type LinkState = { link?: string; error?: string; validoAte?: string } | undefined;
export type RedefinirState = { error?: string } | undefined;

/** O gestor gera um link de uso único para a pessoa criar a senha nova. O gestor nunca vê a senha. */
export async function gerarLinkRedefinicao(userId: number): Promise<LinkState> {
  const gestor = await requireGestor();
  if (!gestor.organizationId || !userId) return { error: "Pessoa inválida." };

  const [alvo] = await db
    .select({ id: users.id, profile: users.profile })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.organizationId, gestor.organizationId)))
    .limit(1);
  if (!alvo) return { error: "Pessoa não encontrada." };
  if (alvo.profile === "master") return { error: "A conta master não pode ser redefinida por aqui." };

  // Poucos links por hora, para não virar um jeito de lotar a tabela.
  if (!(await rateLimit(`gerar-link:${gestor.id}`, 30, 60 * 60 * 1000))) {
    return { error: "Muitos links gerados. Tente novamente mais tarde." };
  }

  const { codigo, hash } = novoCodigo();
  const expiraEm = new Date(Date.now() + VALIDADE_LINK_MS);
  // Um link por vez: o novo cancela os anteriores que ainda não foram usados.
  await db
    .update(redefinicoesSenha)
    .set({ usadoEm: new Date() })
    .where(and(eq(redefinicoesSenha.userId, alvo.id), isNull(redefinicoesSenha.usadoEm)));
  await db.insert(redefinicoesSenha).values({ userId: alvo.id, tokenHash: hash, criadoPorId: gestor.id, expiraEm });

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "diacheck.app.br";
  const proto = host.startsWith("localhost") ? "http" : "https";
  return { link: `${proto}://${host}/redefinir-senha/${codigo}`, validoAte: expiraEm.toISOString() };
}

/** A própria pessoa, com o link na mão, escolhe a senha nova. Vale uma vez. */
export async function redefinirSenha(codigo: string, _prev: RedefinirState, formData: FormData): Promise<RedefinirState> {
  const senha = String(formData.get("senha") ?? "");
  const confirma = String(formData.get("confirma") ?? "");
  if (!codigoComFormatoValido(codigo)) return { error: "Este link não é válido." };
  if (!(await rateLimit(await clientKey("redefinir"), 15, 15 * 60 * 1000))) {
    return { error: "Muitas tentativas. Tente novamente em alguns minutos." };
  }
  if (senha !== confirma) return { error: "As duas senhas precisam ser iguais." };

  const hash = resumoDoCodigo(codigo);
  const [link] = await db
    .select({ id: redefinicoesSenha.id, userId: redefinicoesSenha.userId, username: users.username })
    .from(redefinicoesSenha)
    .innerJoin(users, eq(users.id, redefinicoesSenha.userId))
    .where(and(eq(redefinicoesSenha.tokenHash, hash), isNull(redefinicoesSenha.usadoEm), gt(redefinicoesSenha.expiraEm, new Date())))
    .limit(1);
  if (!link) return { error: "Este link já foi usado ou venceu. Peça um novo ao seu gestor." };

  const erroSenha = validarSenha(senha, link.username);
  if (erroSenha) return { error: erroSenha };

  // "Gasta" o link antes de trocar a senha: se duas pessoas usarem ao mesmo tempo, só uma passa.
  const gasto = await db
    .update(redefinicoesSenha)
    .set({ usadoEm: new Date() })
    .where(and(eq(redefinicoesSenha.id, link.id), isNull(redefinicoesSenha.usadoEm)))
    .returning({ id: redefinicoesSenha.id });
  if (gasto.length === 0) return { error: "Este link já foi usado ou venceu. Peça um novo ao seu gestor." };

  const passwordHash = await bcrypt.hash(senha, 10);
  await db.update(users).set({ passwordHash, senhaAlteradaEm: new Date() }).where(eq(users.id, link.userId));
  // Outros links pendentes dessa pessoa deixam de valer; e o bloqueio por senhas erradas é zerado.
  await db
    .update(redefinicoesSenha)
    .set({ usadoEm: new Date() })
    .where(and(eq(redefinicoesSenha.userId, link.userId), isNull(redefinicoesSenha.usadoEm)));
  await zerarLimite(`login-usuario:${link.username.toLowerCase().slice(0, 80)}`);

  redirect("/login?senha=nova");
}
