// Código do link de redefinição de senha (sem rede nem banco, para poder testar).
// O código vai no link; no banco fica só o resumo SHA-256, então quem lê o banco não consegue usar o link.

import { createHash, randomBytes } from "node:crypto";

export const VALIDADE_LINK_MS = 24 * 60 * 60 * 1000;

export function novoCodigo(): { codigo: string; hash: string } {
  const codigo = randomBytes(32).toString("base64url");
  return { codigo, hash: resumoDoCodigo(codigo) };
}

export function resumoDoCodigo(codigo: string): string {
  return createHash("sha256").update(codigo).digest("hex");
}

/** O código tem o formato esperado? (barra consultas inúteis ao banco) */
export function codigoComFormatoValido(codigo: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(codigo);
}

export function linkAindaVale(l: { expiraEm: Date; usadoEm: Date | null }, agora = new Date()): boolean {
  return l.usadoEm === null && l.expiraEm.getTime() > agora.getTime();
}
