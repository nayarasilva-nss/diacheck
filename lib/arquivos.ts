// Regras de endereço e acesso dos arquivos enviados (fotos e documentos), sem
// rede nem banco, para poder testar. Arquivos novos ficam num armazenamento
// PRIVADO (só abrem passando pelo DiaCheck, com login); os antigos continuam
// públicos até serem migrados e seguem abrindo pelo endereço de sempre.

export type TipoDeArquivo = "privado" | "publico" | "outro";

const HOST_PRIVADO = /^[a-z0-9]+\.private\.blob\.vercel-storage\.com$/i;
const HOST_PUBLICO = /^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/i;

function lerUrl(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

export function tipoDoArquivo(url: string): TipoDeArquivo {
  const u = lerUrl(url);
  if (!u) return "outro";
  if (HOST_PRIVADO.test(u.hostname)) return "privado";
  if (HOST_PUBLICO.test(u.hostname)) return "publico";
  return "outro";
}

/** Caminho do arquivo dentro do armazenamento, ex.: "org-1/suporte/123-foto.jpg". */
export function caminhoDoArquivo(url: string): string | null {
  const u = lerUrl(url);
  if (!u) return null;
  try {
    return decodeURIComponent(u.pathname.replace(/^\/+/, ""));
  } catch {
    return null;
  }
}

/** A empresa dona do arquivo, pela pasta "org-<id>/". */
export function empresaDoCaminho(caminho: string): number | null {
  const m = /^org-([1-9]\d*)\//.exec(caminho);
  return m ? Number(m[1]) : null;
}

export type AreaDoArquivo = "documentos" | "suporte" | "auditorias" | "evidencias" | "outra";

export function areaDoCaminho(caminho: string): AreaDoArquivo {
  const area = caminho.split("/")[1];
  return area === "documentos" || area === "suporte" || area === "auditorias" || area === "evidencias" ? area : "outra";
}

/** Mesmo que enderecoDoArquivo, com o site na frente: para planilhas e PDFs, que saem do navegador. */
export function enderecoCompletoDoArquivo(url: string, origem = "https://diacheck.app.br"): string {
  const e = enderecoDoArquivo(url);
  return e.startsWith("/") ? `${origem}${e}` : e;
}

/** O endereço que as telas devem usar: arquivo privado passa pelo DiaCheck; público segue direto. */
export function enderecoDoArquivo(url: string): string {
  return tipoDoArquivo(url) === "privado" ? `/api/arquivo?u=${encodeURIComponent(url)}` : url;
}

/** O arquivo é do armazenamento do DiaCheck e está na pasta desta empresa? (valida o que o formulário manda gravar) */
export function arquivoDaEmpresa(url: string, organizationId: number): boolean {
  if (tipoDoArquivo(url) === "outro") return false;
  const caminho = caminhoDoArquivo(url);
  return !!caminho && empresaDoCaminho(caminho) === organizationId;
}

/**
 * Esta pessoa pode abrir este arquivo privado?
 * - Só a própria empresa.
 * - Auditorias: só gestor (a auditoria é do gestor).
 * - Suporte: o master, ou quem abriu/é dono do chamado (`donoDoChamado`).
 * - Documentos e evidências: qualquer pessoa da empresa.
 */
export function podeAbrirArquivo(
  viewer: { id: number; organizationId: number | null; profile: string },
  caminho: string,
  extra: { donoDoChamado?: boolean } = {},
): boolean {
  const empresa = empresaDoCaminho(caminho);
  const gestor = viewer.profile === "gestor" || viewer.profile === "master";
  const area = areaDoCaminho(caminho);
  if (viewer.profile === "master" && area === "suporte") return true; // o master atende chamados de todas as empresas
  if (!empresa || viewer.organizationId !== empresa) return false;
  switch (area) {
    case "auditorias":
      return gestor;
    case "suporte":
      return !!extra.donoDoChamado;
    case "documentos":
    case "evidencias":
      return true;
    default:
      return false;
  }
}
