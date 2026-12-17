import "server-only";
import * as webpush from "web-push";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pushEnvios, pushInscricoes, users } from "@/lib/db/schema";
import { classificarFalha, deveApagarAparelho, devolverAviso } from "@/lib/push-regras";

export type AvisoPush = { titulo: string; corpo: string; url?: string; tag?: string };

let configurado = false;
function configurar() {
  if (configurado) return true;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "https://diacheck.app.br", pub, priv);
  configurado = true;
  return true;
}

type Inscricao = typeof pushInscricoes.$inferSelect;
type Resultado = { enviados: number; temporarias: number; apagados: number };

/** Manda para estes aparelhos e cuida do que der errado: apaga o morto, conta a recusa, registra o resto. */
async function enviarParaAparelhos(subs: Inscricao[], aviso: AvisoPush, urgente: boolean): Promise<Resultado> {
  const payload = JSON.stringify({ titulo: aviso.titulo, corpo: aviso.corpo, url: aviso.url ?? "/hoje", tag: aviso.tag });
  const r: Resultado = { enviados: 0, temporarias: 0, apagados: 0 };
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          TTL: 60 * 60,
          timeout: 10_000,
          urgency: urgente ? "high" : "normal",
        });
        r.enviados++;
        if (s.recusas > 0) await db.update(pushInscricoes).set({ recusas: 0, ultimoErro: null }).where(eq(pushInscricoes.id, s.id));
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        const tipo = classificarFalha(status);
        const motivo = status ? `HTTP ${status}` : (e instanceof Error ? e.message : "erro").slice(0, 100);
        console.error(`Push: falha ${tipo} no aparelho ${s.id} (usuário ${s.userId}): ${motivo}`);
        if (deveApagarAparelho(tipo, s.recusas)) {
          await db.delete(pushInscricoes).where(eq(pushInscricoes.id, s.id));
          r.apagados++;
        } else if (tipo === "recusada") {
          await db.update(pushInscricoes).set({ recusas: s.recusas + 1, ultimoErro: motivo }).where(eq(pushInscricoes.id, s.id));
        } else {
          r.temporarias++;
        }
      }
    }),
  );
  return r;
}

/** Envia um aviso a todos os aparelhos das pessoas. Nunca lança: aviso é
 * um extra, não pode derrubar a ação que o gerou. */
export async function enviarPush(userIds: number[], aviso: AvisoPush) {
  try {
    if (userIds.length === 0 || !configurar()) return 0;
    const subs = await db.select().from(pushInscricoes).where(inArray(pushInscricoes.userId, userIds));
    return (await enviarParaAparelhos(subs, aviso, false)).enviados;
  } catch (e) {
    console.error("Falha ao enviar push:", e);
    return 0;
  }
}

/** Gestores da empresa (gestor e master): quem acompanha tudo. */
export async function idsDosGestores(organizationId: number, excetoUserId?: number) {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.organizationId, organizationId), inArray(users.profile, ["gestor", "master"])));
  return rows.map((r) => r.id).filter((id) => id !== excetoUserId);
}

/** Gerentes da unidade (quem confere/recebe requisições dela). */
export async function idsDosGerentesDaUnidade(unitId: number, excetoUserId?: number) {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(and(or(eq(users.unitId, unitId), sql`${unitId} = ANY(${users.requisicaoUnidadesExtras})`), eq(users.profile, "gerente")));
  return rows.map((r) => r.id).filter((id) => id !== excetoUserId);
}

/**
 * Aviso automático uma vez só por pessoa e chave (ex.: "atraso:12:2026-11-09").
 * - Quem não tem aparelho ligado não "gasta" o aviso: se ligar a tempo, ainda recebe.
 * - Se todos os envios falharem por erro passageiro, o aviso volta para a fila e a
 *   próxima rodada (10 min) tenta de novo, enquanto a janela do lembrete durar.
 */
export async function enviarPushUmaVez(userId: number, chave: string, aviso: AvisoPush) {
  try {
    if (!configurar()) return false;
    const subs = await db.select().from(pushInscricoes).where(eq(pushInscricoes.userId, userId));
    if (subs.length === 0) return false;
    const inserido = await db.insert(pushEnvios).values({ userId, chave }).onConflictDoNothing().returning({ id: pushEnvios.id });
    if (inserido.length === 0) return false;
    const r = await enviarParaAparelhos(subs, aviso, true);
    if (devolverAviso(r)) {
      await db.delete(pushEnvios).where(eq(pushEnvios.id, inserido[0].id));
      return false;
    }
    return r.enviados > 0;
  } catch (e) {
    console.error("Falha ao enviar push (uma vez):", e);
    return false;
  }
}

/** Apaga o controle de avisos antigos (a janela de qualquer lembrete é de poucas horas). */
export async function limparControleDePush() {
  const r = await db.delete(pushEnvios).where(sql`${pushEnvios.createdAt} < now() - interval '60 days'`).returning({ id: pushEnvios.id });
  return r.length;
}
