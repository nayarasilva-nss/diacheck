"use server";

import { and, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireGestor } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { catalogItems, jobFunctions, organizations, requisicoes, units } from "@/lib/db/schema";
import { chamarErp, enviarPendentesAoErp, enviarRequisicaoAoErp, ligacaoDaEmpresa } from "@/lib/erp/integracao";
import { enviarAcompanhamentoPendente } from "@/lib/erp/ocorrencias";
import { aplicarEspelho, planoEspelho, type PlanoEspelho } from "@/lib/erp/espelho";
import { empresaPodeUsarErp } from "@/lib/erp/connection-policy";

async function requireGestorErp() {
  const gestor = await requireGestor();
  if (!empresaPodeUsarErp(gestor.organizationId, process.env.ERP_ORGANIZATION_ID)) {
    throw new Error("A integração ERP não está disponível para esta empresa.");
  }
  return gestor;
}

export type ActionState = { error?: string; ok?: string } | undefined;

function revalidar() {
  revalidatePath("/gerenciar");
  revalidatePath("/requisicoes");
}

/** Cada unidade do checklist: qual empresa do ERP ela é. O local de onde sai a requisição o ERP decide pelo tipo. */
export async function salvarUnidadesErp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const gestor = await requireGestorErp();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };
  const lista = await db.select({ id: units.id }).from(units).where(eq(units.organizationId, gestor.organizationId));
  for (const u of lista) {
    const cnpj = String(formData.get(`cnpj-${u.id}`) ?? "").replace(/\D/g, "");
    if (cnpj && cnpj.length !== 14) return { error: "CNPJ inválido em uma das unidades." };
    await db
      .update(units)
      .set({ erpCnpj: cnpj || null })
      .where(and(eq(units.id, u.id), eq(units.organizationId, gestor.organizationId)));
  }
  after(async () => { await enviarPendentesAoErp(gestor.organizationId!).catch(() => 0); await enviarAcompanhamentoPendente(gestor.organizationId!, 500).catch(() => 0); });
  revalidar();
  return { ok: "Unidades salvas." };
}

/** Cada produto do catálogo: o item do ERP (código) e o fator de conversão. */
export async function salvarItensErp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const gestor = await requireGestorErp();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };
  const ids = formData.getAll("item").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);
  if (ids.length === 0) return { error: "Nada para salvar." };
  const meus = new Set(
    (await db.select({ id: catalogItems.id }).from(catalogItems)
      .where(and(eq(catalogItems.organizationId, gestor.organizationId), inArray(catalogItems.id, ids)))).map((r) => r.id),
  );
  let ligados = 0;
  const semFator: number[] = [];
  for (const id of ids) {
    if (!meus.has(id)) continue;
    // "CODIGO — nome (UN)" vindo da lista: o código é o que vem antes do travessão
    const escolhido = String(formData.get(`erp-${id}`) ?? "").split(" — ")[0]!.trim();
    const fatorTexto = String(formData.get(`fator-${id}`) ?? "").trim().replace(",", ".");
    const fator = fatorTexto === "" ? null : Number(fatorTexto);
    // escolheu o item mas não disse o fator: não liga (seria baixa errada) e avisa
    if (escolhido && (fator === null || !(fator > 0))) {
      semFator.push(id);
      continue;
    }
    await db
      .update(catalogItems)
      .set({ erpItemCodigo: escolhido || null, erpFator: escolhido && fator ? fator.toFixed(6) : null })
      .where(eq(catalogItems.id, id));
    if (escolhido) ligados++;
  }
  after(async () => { await enviarPendentesAoErp(gestor.organizationId!).catch(() => 0); await enviarAcompanhamentoPendente(gestor.organizationId!, 500).catch(() => 0); });
  revalidar();
  const aviso = semFator.length > 0 ? ` ${semFator.length} ficaram sem ligar porque falta o fator.` : "";
  return { ok: `Salvo: ${ligados} produto${ligados === 1 ? "" : "s"} ligado${ligados === 1 ? "" : "s"} ao ERP.${aviso}` };
}

/** Manda de novo uma requisição (depois de corrigir o que deu erro). */
export async function reenviarRequisicaoErp(formData: FormData) {
  const gestor = await requireGestorErp();
  const id = Number(formData.get("id"));
  const [r] = await db.select({ id: requisicoes.id }).from(requisicoes)
    .where(and(eq(requisicoes.id, id), eq(requisicoes.organizationId, gestor.organizationId!))).limit(1);
  if (!r) return;
  await enviarRequisicaoAoErp(r.id);
  revalidar();
}

/**
 * Coloca na fila as requisições conferidas antes da ligação existir, a
 * partir de uma data — para mandar ao ERP o consumo de um mês já passado.
 */
export async function enviarConferidasDesde(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const gestor = await requireGestorErp();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };
  const desde = String(formData.get("desde") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde)) return { error: "Escolha a data." };
  const marcadas = await db
    .update(requisicoes)
    .set({ erpStatus: "pendente", erpMensagem: null })
    .where(and(
      eq(requisicoes.organizationId, gestor.organizationId),
      eq(requisicoes.status, "conferida"),
      eq(requisicoes.erpStatus, "nao_enviada"),
      gte(requisicoes.concluidoEm, new Date(`${desde}T03:00:00Z`)),
    ))
    .returning({ id: requisicoes.id });
  after(() => enviarPendentesAoErp(gestor.organizationId!, 500).catch(() => 0));
  revalidar();
  return { ok: `${marcadas.length} requisiç${marcadas.length === 1 ? "ão entrou" : "ões entraram"} na fila do ERP. O envio roda em segundo plano: atualize a página em alguns instantes.` };
}

/** Tenta de novo tudo o que está pendente ou aguardando. */
export async function tentarPendentesErp(): Promise<ActionState> {
  const gestor = await requireGestorErp();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };
  const n = await enviarPendentesAoErp(gestor.organizationId, 100);
  revalidar();
  return { ok: `${n} enviada${n === 1 ? "" : "s"}.` };
}

/**
 * O setor do ERP de cada função. Na requisição, quem tem setor vê só os
 * produtos do setor (o ERP marca quais são); sem setor, vê tudo.
 */
export async function salvarSetoresFuncoes(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const gestor = await requireGestorErp();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };
  const lista = await db.select({ id: jobFunctions.id }).from(jobFunctions).where(eq(jobFunctions.organizationId, gestor.organizationId));
  for (const f of lista) {
    const setor = String(formData.get(`setor-${f.id}`) ?? "").trim().slice(0, 60);
    await db
      .update(jobFunctions)
      .set({ erpSetor: setor || null })
      .where(and(eq(jobFunctions.id, f.id), eq(jobFunctions.organizationId, gestor.organizationId)));
  }
  revalidar();
  return { ok: "Setores salvos." };
}

export type EstadoEspelho = { error?: string; ok?: string; plano?: PlanoEspelho; aplicado?: boolean } | undefined;

/** O que o espelho do catálogo do ERP vai mudar aqui — sem mudar nada. */
export async function verEspelhoErp(): Promise<EstadoEspelho> {
  const gestor = await requireGestorErp();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };
  try {
    return { plano: await planoEspelho(gestor.organizationId) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Não foi possível ler o ERP." };
  }
}

/** Deixa o catálogo daqui igual ao do ERP (ver lib/erp/espelho.ts). */
export async function aplicarEspelhoErp(): Promise<EstadoEspelho> {
  const gestor = await requireGestorErp();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };
  try {
    const plano = await aplicarEspelho(gestor.organizationId);
    revalidar();
    return { plano, aplicado: true, ok: "Catálogo igual ao do ERP." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Não foi possível aplicar." };
  }
}

/**
 * A ligação com o ERP, por empresa (fase multi-empresa): endereço e chave
 * ficam na organizations. Em branco = desligar (a empresa usa o checklist
 * sozinho). A chave nunca volta ao cliente: o form a guarda em password.
 */
export async function salvarLigacaoErp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const gestor = await requireGestorErp();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };
  const url = String(formData.get("erp_api_url") ?? "").trim().replace(/\/+$/, "");
  const token = String(formData.get("erp_api_token") ?? "").trim();
  if (url && !/^https:\/\/.+/.test(url)) return { error: "O endereço do ERP precisa ser https://…" };
  if (!url !== !token) return { error: "Informe o endereço e a chave juntos (ou deixe os dois em branco para desligar)." };
  await db
    .update(organizations)
    .set({ erpApiUrl: url || null, erpApiToken: token || null })
    .where(eq(organizations.id, gestor.organizationId));
  revalidatePath("/gerenciar");
  return { ok: url ? "Ligação com o ERP salva." : "Ligação desligada: o checklist segue funcionando sozinho." };
}

/**
 * A chave do ERP de cada loja (17/12/2026), gerada no ERP em Configurações › Empresa › Integrações. Antes de gravar,
 * confere com o ERP que a chave é mesmo daquela loja (o ERP recusa com 401 a chave errada e com 403 a de outra loja).
 * "tirar" apaga a chave da loja: ela volta a usar a chave geral, se houver. A chave nunca volta para a tela.
 */
export async function salvarChavesLojas(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const gestor = await requireGestorErp();
  if (!gestor.organizationId) return { error: "Conta sem empresa associada" };
  const lojas = await db.select({ id: units.id, name: units.name, cnpj: units.erpCnpj })
    .from(units).where(and(eq(units.organizationId, gestor.organizationId), isNotNull(units.erpCnpj)));
  const base = await ligacaoDaEmpresa(gestor.organizationId);
  const feitas: string[] = [];
  for (const u of lojas) {
    if (formData.get(`tirar-${u.id}`) === "1") {
      await db.update(units).set({ erpApiToken: null }).where(and(eq(units.id, u.id), eq(units.organizationId, gestor.organizationId)));
      feitas.push(`${u.name}: chave tirada`);
      continue;
    }
    const chave = String(formData.get(`chave-${u.id}`) ?? "").trim();
    if (!chave) continue;
    if (!base) return { error: "Falta o endereço do ERP na ligação da empresa." };
    let aviso = "";
    try {
      const r = await chamarErp(`/api/estoque?cnpj=${u.cnpj}`, { signal: AbortSignal.timeout(8_000) }, { url: base.url, token: chave });
      if (r.status === 401) return { error: `${u.name}: o ERP não reconhece essa chave (copiada inteira? foi revogada?). Nada foi gravado desta loja.` };
      if (r.status === 403) return { error: `${u.name}: essa chave é de outra loja no ERP. Nada foi gravado desta loja.` };
      if (!r.ok) aviso = " (o ERP respondeu com erro ao conferir; gravada assim mesmo)";
    } catch {
      aviso = " (o ERP não respondeu para conferir; gravada assim mesmo)";
    }
    await db.update(units).set({ erpApiToken: chave }).where(and(eq(units.id, u.id), eq(units.organizationId, gestor.organizationId)));
    feitas.push(`${u.name}: chave gravada${aviso}`);
  }
  revalidatePath("/gerenciar");
  return feitas.length ? { ok: `${feitas.join(" · ")}.` } : { error: "Nenhuma chave colada." };
}
