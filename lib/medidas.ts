/**
 * As medidas do catálogo e das requisições (15/12/2026, a Nay: "grama vira kg e ml vira litro, pra ter todas a mesma
 * linguagem"): kg, L, un, cx e pct — as mesmas do ERP. O banco ainda aceita g e ml (o tipo é antigo), mas nada novo
 * entra nelas; a migração 0058 passou o que existia para kg e L.
 */
export const MEDIDAS = ["kg", "L", "un", "cx", "pct"] as const;
export type Medida = (typeof MEDIDAS)[number];
export const ehMedida = (v: string): v is Medida => (MEDIDAS as readonly string[]).includes(v);

/** O nome da medida pequena que a pessoa pode ter usado por engano. */
export const medidaMenor = (medida: string) => (medida === "L" ? "ml" : "g");

/**
 * kg ou L digitado em gramas ou ml (a balança mostra gramas: 9500 num pedido de 5 kg). Com referência (o pedido, o
 * conferido), é 100 vezes ou mais ela; sem referência, 500 ou mais. Abaixo de 20 nunca é.
 */
export function pareceGramas(medida: string, valor: number, referencia?: number | null): boolean {
  if (medida !== "kg" && medida !== "L") return false;
  if (!(valor >= 20)) return false;
  if (referencia && referencia > 0) return valor >= 100 * referencia;
  return valor >= 500;
}
