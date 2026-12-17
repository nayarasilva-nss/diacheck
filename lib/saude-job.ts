// Estado do job de lembretes a partir da hora da última rodada (sem rede nem banco, para poder testar).
// O job deve rodar a cada 10 minutos.

export type SaudeDoJob = { estado: "ok" | "atencao" | "parado" | "sem-registro"; minutos: number | null };

export function saudeDoJob(ultimaRodada: Date | null, agora = new Date()): SaudeDoJob {
  if (!ultimaRodada) return { estado: "sem-registro", minutos: null };
  const minutos = Math.max(0, Math.round((agora.getTime() - ultimaRodada.getTime()) / 60000));
  if (minutos <= 25) return { estado: "ok", minutos };
  if (minutos <= 60) return { estado: "atencao", minutos };
  return { estado: "parado", minutos };
}

export function tempoPorExtenso(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  return h < 24 ? `${h} h ${minutos % 60} min` : `${Math.floor(h / 24)} dia(s)`;
}
