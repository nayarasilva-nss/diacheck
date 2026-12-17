// Fila da tela Hoje: junta o que a pessoa precisa fazer e põe em ordem de urgência.
// Regra pura (sem banco), para poder testar.

export type ItemDaFila = {
  chave: string;
  titulo: string;
  meta: string;
  href: string;
  acao: string;
  /** 0 = atrasado ou vence hoje sem folga, 1 = tem prazo, 2 = sem prazo */
  nivel: 0 | 1 | 2;
  /** desempate dentro do mesmo nível (ex.: minutos do prazo; menor primeiro) */
  ordem: number;
};

export function ordenarFila(itens: ItemDaFila[]): ItemDaFila[] {
  return itens
    .map((item, i) => ({ item, i }))
    .sort((a, b) => a.item.nivel - b.item.nivel || a.item.ordem - b.item.ordem || a.i - b.i)
    .map((x) => x.item);
}

/** Nível e texto de um checklist conforme o horário-limite (minutos do dia de checklist; null = sem prazo). */
export function urgenciaDoChecklist(prazoMin: number | null, agoraMin: number, prazoTexto: string | null) {
  if (prazoMin === null) return { nivel: 2 as const, ordem: 0, meta: "" };
  if (prazoMin < agoraMin) return { nivel: 0 as const, ordem: prazoMin, meta: `venceu às ${prazoTexto}` };
  return { nivel: 1 as const, ordem: prazoMin, meta: `até ${prazoTexto}` };
}

/** Pendência do diário de bordo: vencida ou para hoje = 0; prazo futuro = 1; sem prazo = 2. */
export function urgenciaDaPendencia(prazo: string | null, hojeISO: string) {
  if (!prazo) return { nivel: 2 as const, ordem: 0, meta: "" };
  if (prazo < hojeISO) return { nivel: 0 as const, ordem: 0, meta: "prazo vencido" };
  if (prazo === hojeISO) return { nivel: 0 as const, ordem: 1, meta: "prazo hoje" };
  return { nivel: 1 as const, ordem: 2000, meta: `prazo ${prazo.slice(8)}/${prazo.slice(5, 7)}` };
}
