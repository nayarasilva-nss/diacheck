import { and, eq, or } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { supportTickets } from "@/lib/db/schema";
import { caminhoDoArquivo, podeAbrirArquivo, tipoDoArquivo } from "@/lib/arquivos";
import { abrirArquivoPrivado } from "@/lib/arquivos-servidor";

/**
 * Entrega um arquivo privado (foto ou documento) a quem tem permissão.
 * `?u=` é o endereço guardado no banco. Só atende endereços do nosso armazenamento
 * privado: nunca busca um endereço qualquer (evita servidor sendo usado para acessar outros sites).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  const url = new URL(request.url).searchParams.get("u") ?? "";
  if (tipoDoArquivo(url) !== "privado") return new Response("Arquivo inválido", { status: 400 });
  const caminho = caminhoDoArquivo(url);
  if (!caminho) return new Response("Arquivo inválido", { status: 400 });

  // Foto de chamado: só quem abriu o chamado (ou o master, tratado na regra).
  let donoDoChamado = false;
  if (caminho.split("/")[1] === "suporte") {
    const [t] = await db
      .select({ id: supportTickets.id })
      .from(supportTickets)
      .where(and(eq(supportTickets.photoUrl, url), or(eq(supportTickets.userId, user.id), eq(supportTickets.openedById, user.id))))
      .limit(1);
    donoDoChamado = Boolean(t);
  }

  if (!podeAbrirArquivo(user, caminho, { donoDoChamado })) return new Response("Sem permissão", { status: 403 });

  let arquivo;
  try {
    arquivo = await abrirArquivoPrivado(url);
  } catch {
    return new Response("Erro ao carregar o arquivo", { status: 502 });
  }
  if (!arquivo || arquivo.statusCode !== 200) return new Response("Arquivo não encontrado", { status: 404 });

  return new Response(arquivo.stream, {
    headers: {
      "Content-Type": arquivo.blob.contentType,
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      // Só o navegador de quem pediu guarda; nunca um cache compartilhado.
      "Cache-Control": "private, max-age=300",
    },
  });
}
