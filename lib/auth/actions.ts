"use server";

import { sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { createSession, deleteSession } from "./session";
import { clientKey, limiteEstourado, rateLimit, zerarLimite } from "./rate-limit";
import { clearCoveringUnit } from "./covering-unit";
import { clearGestorFuncao } from "./gestor-funcao";

export type LoginState = { error?: string } | undefined;

export async function login(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: "Preencha usuário e senha" };
  }

  // Força bruta, em duas frentes (contadores no banco, valem para todas as instâncias):
  // 1) por IP: no máximo 30 tentativas a cada 5 minutos;
  // 2) por usuário: no máximo 8 SENHAS ERRADAS em 15 minutos, de qualquer IP.
  //    Só erros contam (o acerto zera), e a conta existir ou não dá a mesma resposta.
  const MUITAS = { error: "Muitas tentativas. Tente novamente em alguns minutos." };
  const chaveUsuario = `login-usuario:${username.slice(0, 80)}`;
  if (!(await rateLimit(await clientKey("login"), 30, 5 * 60 * 1000))) return MUITAS;
  if (await limiteEstourado(chaveUsuario, 8)) return MUITAS;

  // O usuário é comparado sem diferenciar maiúsculas: o teclado do celular
  // põe a primeira letra maiúscula e há logins antigos cadastrados assim.
  const rows = await db
    .select()
    .from(users)
    .where(sql`lower(${users.username}) = ${username}`)
    .limit(1);

  const user = rows[0];
  // Senha exata primeiro; se falhar e só diferir por espaço no começo ou no
  // fim (o autocompletar do celular costuma acrescentar), tenta sem ele.
  let passwordMatches = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (user && !passwordMatches && password !== password.trim()) {
    passwordMatches = await bcrypt.compare(password.trim(), user.passwordHash);
  }

  if (!user || !passwordMatches) {
    await rateLimit(chaveUsuario, 8, 15 * 60 * 1000);
    return { error: "Usuário ou senha inválidos" };
  }

  await zerarLimite(chaveUsuario);
  await createSession({ userId: user.id, profile: user.profile });
  redirect("/hoje");
}

export async function logout() {
  await deleteSession();
  // Cookies operacionais (cobertura de unidade, função do gestor) não devem
  // sobreviver ao logout: a próxima sessão começa do zero.
  await Promise.all([clearCoveringUnit(), clearGestorFuncao()]);
  redirect("/login");
}
