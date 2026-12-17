// Regras do envio de push (sem rede nem banco, para poder testar).

export type TipoDeFalha = "morta" | "recusada" | "temporaria";

/** Quantas recusas seguidas até desistir de um aparelho. */
export const MAX_RECUSAS = 10;

/**
 * - morta: o aparelho não existe mais (404/410): apagar já.
 * - recusada: o serviço de push recusa este aparelho (400/401/403/413...): conta, e some depois de várias.
 * - temporaria: erro passageiro (rede, 429, 5xx, tempo esgotado): não culpa o aparelho; tenta de novo depois.
 */
export function classificarFalha(status: number | undefined): TipoDeFalha {
  if (status === 404 || status === 410) return "morta";
  if (status === undefined || status === 408 || status === 429 || status >= 500) return "temporaria";
  return "recusada";
}

/** Depois desta falha, o aparelho deve ser apagado? (`recusasAntes` = recusas seguidas já anotadas) */
export function deveApagarAparelho(tipo: TipoDeFalha, recusasAntes: number): boolean {
  if (tipo === "morta") return true;
  if (tipo === "recusada") return recusasAntes + 1 >= MAX_RECUSAS;
  return false;
}

/** O aviso "uma vez só" deve voltar para a fila? Só quando ninguém recebeu e houve erro passageiro. */
export function devolverAviso(r: { enviados: number; temporarias: number }): boolean {
  return r.enviados === 0 && r.temporarias > 0;
}
