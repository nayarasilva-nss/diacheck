import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/auth/session";

/**
 * Sessão que não vale mais (senha trocada, usuário removido): apaga o cookie e manda para o login.
 * Precisa ser uma rota porque páginas não podem apagar cookie, e com o cookie ainda lá o
 * login mandaria a pessoa de volta para dentro (laço).
 */
export async function GET(request: Request) {
  await deleteSession();
  return NextResponse.redirect(new URL("/login?sessao=expirada", request.url));
}
