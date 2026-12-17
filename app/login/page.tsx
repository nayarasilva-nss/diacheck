import Image from "next/image";
import Link from "next/link";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ senha?: string; sessao?: string }> }) {
  const { senha, sessao } = await searchParams;
  // A tela de login não sabe que empresa é: o logo/genérico fica neutro —
  // "Sistema de Checklists" serve a qualquer cliente (fase multi-empresa).
  return (
    <div className="login-container">
      <div className="login-card">
        <Image
          src="/diacheck-icon.png"
          alt="DiaCheck"
          width={64}
          height={64}
          className="login-logo"
          priority
        />
        <h1>DiaCheck</h1>
        <p>Tudo em ordem, do começo ao fim do dia.</p>
        {senha === "nova" && <p className="login-ok">Senha trocada! Entre com a senha nova.</p>}
        {sessao === "expirada" && <p className="login-error">Sua sessão terminou. Entre de novo.</p>}
        <LoginForm />
        <p style={{ marginTop: 12, fontSize: 13, textAlign: "center" }}>Esqueceu a senha? Peça ao seu gestor um link para criar outra.</p>
        <p style={{ marginTop: 16, fontSize: 13, textAlign: "center" }}>
          Sua empresa ainda não usa o sistema?{" "}
          <Link href="/signup">Criar empresa</Link>
        </p>
      </div>
    </div>
  );
}
