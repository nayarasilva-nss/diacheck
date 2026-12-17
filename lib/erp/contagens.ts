import "server-only";
import { chamarErp, type LigacaoErp } from "./integracao";

/**
 * Contagem de estoque no ERP, pelo app. A contagem mora lá: aqui só se lê o
 * que contar e se manda o que foi contado. Às cegas — o ERP nunca manda o
 * saldo do sistema. Entregue para conferência, quem confere e fecha é o
 * gerente, no ERP (as diferenças viram ajuste de estoque lá).
 */

export type ContagemResumo = { id: number; local: string; escopo: string; data: string; status: "aberta" | "contada"; itens: number; contados: number; curva: string | null };
export type LocalLivre = { id: number; nome: string };
/** Contagem total dos últimos 7 dias: quantos locais ativos a unidade tem e em quantos ela foi entregue ou toda contada. */
export type ContagemDaSemana = { desde: string; locais: number; contados: number };
export type ContagemDevida = { agenda_id: number; local: string; curva: string; dias_desde: number | null; periodicidade_dias: number };
export type ItemContagem = {
  linha_id: number; codigo: string; nome: string; unidade_uso: string; categoria: string;
  setores: string[]; dono: string | null; qtd_contada: string | null; contado_por: string | null;
};
export type ContagemDetalhe = { id: number; local: string; status: string; escopo: string; data: string; unidade: string; itens: ItemContagem[] };

async function pedir<T>(caminho: string, init?: RequestInit, ligacao?: LigacaoErp | null): Promise<T> {
  if (!ligacao) throw new Error("A ligação com o ERP não está configurada para esta empresa.");
  let r: Response;
  try {
    r = await chamarErp(caminho, init, ligacao);
  } catch {
    throw new Error("Não foi possível falar com o ERP agora. Tente de novo em instantes.");
  }
  const corpo = (await r.json().catch(() => ({}))) as T & { erro?: string };
  if (!r.ok) throw new Error(corpo.erro ?? `O ERP respondeu com erro ${r.status}.`);
  return corpo;
}

export function contagensNoErp(cnpj: string, ligacao?: LigacaoErp | null) {
  // `locais` (locais sem contagem aberta) só vem de um ERP atualizado; sem ele, a lista fica vazia.
    return pedir<{ unidade: string; contagens: ContagemResumo[]; devidas: ContagemDevida[]; locais?: LocalLivre[]; semana?: ContagemDaSemana }>(`/api/contagens?cnpj=${cnpj}`, undefined, ligacao);
}

export function abrirContagemNoErp(cnpj: string, agendaId: number, ligacao?: LigacaoErp | null) {
    return pedir<{ id: number; local: string }>("/api/contagens", { method: "POST", body: JSON.stringify({ cnpj, agenda_id: agendaId }) }, ligacao);
}

/** Abre a contagem de todos os itens de um local, fora da agenda. */
export function abrirContagemTotalNoErp(cnpj: string, localId: number, ligacao?: LigacaoErp | null) {
    return pedir<{ id: number; local: string }>("/api/contagens", { method: "POST", body: JSON.stringify({ cnpj, local_id: localId, escopo: "total" }) }, ligacao);
}

export function contagemNoErp(id: number, cnpj: string, ligacao?: LigacaoErp | null) {
    return pedir<ContagemDetalhe>(`/api/contagens/${id}?cnpj=${cnpj}`, undefined, ligacao);
}

export function gravarContagemNoErp(id: number, cnpj: string, quem: string, itens: { linha_id: number; qtd: string | null }[], terminar: boolean, ligacao?: LigacaoErp | null) {
  return pedir<{ ok: boolean; gravadas: number; falta: number; status: string }>(`/api/contagens/${id}`, {
    method: "POST",
    body: JSON.stringify({ cnpj, quem, itens, terminar }),
  }, ligacao);
}
