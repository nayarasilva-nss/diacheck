import "server-only";
import { get } from "@vercel/blob";

/** Token do armazenamento privado. Enquanto não existir, tudo segue como antes (envios públicos). */
export function tokenPrivado(): string | undefined {
  return process.env.BLOB_PRIVATE_READ_WRITE_TOKEN || undefined;
}

export const enviosPrivadosLigados = () => Boolean(tokenPrivado());

/** Abre um arquivo privado (endereço completo do armazenamento) como fluxo, ou null se não existir. */
export async function abrirArquivoPrivado(url: string) {
  const token = tokenPrivado();
  if (!token) return null;
  return get(url, { access: "private", token });
}
