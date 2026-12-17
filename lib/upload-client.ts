"use client";

import { upload } from "@vercel/blob/client";

let acesso: Promise<"private" | "public"> | null = null;

/** O servidor diz se os arquivos novos vão para o armazenamento privado ou (ainda) para o público. */
function modoDeAcesso() {
  acesso ??= fetch("/api/upload")
    .then((r) => r.json())
    .then((j) => (j.access === "private" ? "private" : "public") as "private" | "public")
    .catch(() => "public" as const);
  return acesso;
}

/** Envia um arquivo e devolve o endereço para guardar no banco. */
export async function enviarArquivo(caminho: string, arquivo: File | Blob): Promise<string> {
  const blob = await upload(caminho, arquivo, { access: await modoDeAcesso(), handleUploadUrl: "/api/upload" });
  return blob.url;
}
