export type LigacaoErp = { url: string; token: string };

/** O ERP é exclusivo da empresa Kenkyo identificada no ambiente do servidor. */
export function empresaPodeUsarErp(
  organizationId: number | null | undefined,
  empresaAutorizada: string | undefined,
): boolean {
  return !!organizationId && !!empresaAutorizada && /^[1-9]\d*$/.test(empresaAutorizada)
    && String(organizationId) === empresaAutorizada;
}

export function selecionarLigacaoErp(
  organizationId: number | null | undefined,
  empresa: { url: string | null; token: string | null } | null | undefined,
  legado: { organizationId: string | undefined; url: string | undefined; token: string | undefined },
): LigacaoErp | null {
  if (!empresa || !empresaPodeUsarErp(organizationId, legado.organizationId)) return null;
  if (empresa.url && empresa.token) return { url: empresa.url, token: empresa.token };
  if (legado.url && legado.token) return { url: legado.url, token: legado.token };
  return null;
}
