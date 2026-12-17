import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * Limite de tentativas guardado no banco: vale para todas as instâncias do
 * servidor (a versão em memória só valia dentro de uma instância).
 *
 * Se o banco falhar, cai para a memória desta instância em vez de travar o
 * login de todo mundo: o limite fica mais fraco, mas o sistema segue de pé.
 */

type Bucket = { count: number; resetAt: number };
const memoria = new Map<string, Bucket>();

function usarMemoria(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const b = memoria.get(key);
  if (!b || b.resetAt <= now) {
    memoria.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (b.count >= max) return false;
  b.count++;
  return true;
}

/** Limpeza ocasional das linhas vencidas, para a tabela não crescer sem fim. */
function limparVencidas() {
  if (Math.random() > 0.02) return;
  void db.execute(sql`delete from limites_acesso where expira_em < now() - interval '1 day' and chave not like 'cron:%'`).catch(() => {});
}

/** Conta 1 tentativa. Devolve false quando o limite da janela já foi atingido. */
export async function rateLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  try {
    const r = await db.execute<{ contagem: number }>(sql`
      insert into limites_acesso (chave, contagem, expira_em)
      values (${key}, 1, now() + (${windowMs} * interval '1 millisecond'))
      on conflict (chave) do update set
        contagem = case when limites_acesso.expira_em <= now() then 1 else limites_acesso.contagem + 1 end,
        expira_em = case when limites_acesso.expira_em <= now() then now() + (${windowMs} * interval '1 millisecond') else limites_acesso.expira_em end
      returning contagem`);
    limparVencidas();
    return Number(r.rows[0].contagem) <= max;
  } catch (e) {
    console.error("rateLimit: banco indisponível, usando memória", e);
    return usarMemoria(key, max, windowMs);
  }
}

/** Já passou do limite nesta janela? (não conta tentativa) */
export async function limiteEstourado(key: string, max: number): Promise<boolean> {
  try {
    const r = await db.execute<{ contagem: number }>(
      sql`select contagem from limites_acesso where chave = ${key} and expira_em > now()`,
    );
    return r.rows.length > 0 && Number(r.rows[0].contagem) >= max;
  } catch {
    return false;
  }
}

/** Zera o contador (ex.: depois de um login correto). */
export async function zerarLimite(key: string): Promise<void> {
  try {
    await db.execute(sql`delete from limites_acesso where chave = ${key}`);
  } catch {
    /* sem importância */
  }
}

/** IP do pedido atual, caindo para uma chave fixa quando não há proxy header. */
export async function clientKey(prefix: string): Promise<string> {
  const { headers } = await import("next/headers");
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "desconhecido";
  return `${prefix}:${ip}`;
}
