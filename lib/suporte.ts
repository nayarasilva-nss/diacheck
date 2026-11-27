// Constantes de suporte (sem server-only: a interface também usa).
export const CATEGORIAS: Record<string, string> = {
  erro: "Algo não funciona",
  duvida: "Dúvida de uso",
  acesso: "Acesso ou senha",
  sugestao: "Sugestão",
  outro: "Outro assunto",
};

export const STATUS_LABEL: Record<string, string> = {
  aberto: "Aberto",
  "em-andamento": "Em andamento",
  resolvido: "Resolvido",
};

export function isMaster(viewer: { profile: string }) {
  return viewer.profile === "master";
}
