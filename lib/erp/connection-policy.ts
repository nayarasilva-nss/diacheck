export type LigacaoErp = { url: string; token: string };

/** O ERP é exclusivo da empresa Kenkyo identificada no ambiente do servidor. */
export function empresaPodeUsarErp(
  organizationId: number | null | undefined,
  empresaAutorizada: string | undefined,
): boolean {
  return !!organizationId && !!empresaAutorizada && /^[1-9]\d*$/.test(empresaAutorizada)
    && String(organizationId) === empresaAutorizada;
}

/**
 * A ligação que vale para um pedido ao ERP (17/12/2026, chave por loja). Cada loja pode ter a sua chave (units.erp_api_token,
 * gerada no ERP): com ela o ERP só aceita os dados daquela loja. O pedido de uma loja (`cnpj`) usa a chave dela; sem chave
 * própria, a geral (da empresa ou do ambiente), enquanto existir. Sem `cnpj` (catálogo, saber se há ligação), a geral ou,
 * sem ela, a de qualquer loja — o catálogo é o mesmo para todas.
 */
export function selecionarLigacaoErp(
  organizationId: number | null | undefined,
  empresa: { url: string | null; token: string | null } | null | undefined,
  legado: { organizationId: string | undefined; url: string | undefined; token: string | undefined },
  lojas: { cnpj: string; token: string }[] = [],
  cnpj?: string | null,
): LigacaoErp | null {
  if (!empresa || !empresaPodeUsarErp(organizationId, legado.organizationId)) return null;
  const geral = empresa.url && empresa.token ? { url: empresa.url, token: empresa.token }
    : legado.url && legado.token ? { url: legado.url, token: legado.token } : null;
  const url = empresa.url || legado.url;
  if (!url) return null;
  const daLoja = cnpj ? lojas.find((l) => l.cnpj === cnpj) : undefined;
  if (daLoja) return { url, token: daLoja.token };
  if (geral) return geral;
  if (!cnpj && lojas[0]) return { url, token: lojas[0].token };
  return null;
}
