import Image from "next/image";
import Link from "next/link";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { redefinicoesSenha, users } from "@/lib/db/schema";
import { codigoComFormatoValido, resumoDoCodigo } from "@/lib/auth/redefinicao";
import { RedefinirForm } from "./RedefinirForm";

export const metadata = { title: "Nova senha — DiaCheck", robots: { index: false, follow: false } };

export default async function RedefinirSenhaPage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  let nome: string | null = null;
  if (codigoComFormatoValido(codigo)) {
    const [l] = await db
      .select({ nome: users.name })
      .from(redefinicoesSenha)
      .innerJoin(users, eq(users.id, redefinicoesSenha.userId))
      .where(and(eq(redefinicoesSenha.tokenHash, resumoDoCodigo(codigo)), isNull(redefinicoesSenha.usadoEm), gt(redefinicoesSenha.expiraEm, new Date())))
      .limit(1);
    nome = l?.nome ?? null;
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <Image src="/diacheck-icon.png" alt="DiaCheck" width={64} height={64} className="login-logo" priority />
        <h1>Nova senha</h1>
        {nome ? (
          <>
            <p>Olá, {nome.split(" ")[0]}. Escolha a sua nova senha.</p>
            <RedefinirForm codigo={codigo} />
          </>
        ) : (
          <>
            <p>Este link já foi usado ou venceu. Peça um novo ao seu gestor.</p>
            <p style={{ marginTop: 16, fontSize: 13, textAlign: "center" }}>
              <Link href="/login">Voltar ao login</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
