// Regras de quem entra no "esperado" dos indicadores (sem banco, para testar).

/**
 * Um checklist de uma pessoa num dia entra na conta (esperado)?
 *
 * - Sem resposta, só depois que a pessoa e o modelo existiam: um modelo criado hoje não era
 *   esperado na semana passada, e quem entrou ontem não "faltou" antes disso.
 * - Modelo arquivado não é mais esperado; mas o que foi respondido nele no
 *   passado continua valendo (o histórico não some quando o modelo é trocado).
 * - Checklist em que tudo foi "não se aplica" sai da conta: nada era de
 *   responsabilidade da pessoa naquele dia.
 */
export function entraNaConta(c: {
  date: string;
  pessoaDesde: string;
  modeloDesde: string;
  modeloAtivo: boolean;
  respondeuAlgo: boolean;
  tudoNaoSeAplica: boolean;
}) {
  if (c.tudoNaoSeAplica) return false;
  if (c.respondeuAlgo) return true; // o que foi respondido sempre conta
  return c.date >= c.pessoaDesde && c.modeloAtivo && c.date >= c.modeloDesde;
}

/**
 * Em qual unidade o checklist aconteceu: a das respostas (a mais recente, se
 * houver mais de uma), e não a unidade em que a pessoa está cadastrada hoje.
 * Assim, quem foi transferida ou cobriu outra loja não leva o histórico junto.
 */
export function unidadeDoChecklist(
  respostas: { unitId: number | null; completedAt: Date | null }[],
  unidadeDaPessoa: number | null,
) {
  const comUnidade = respostas
    .filter((r) => r.unitId !== null)
    .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0));
  return comUnidade[0]?.unitId ?? unidadeDaPessoa;
}
