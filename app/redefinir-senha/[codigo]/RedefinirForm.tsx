"use client";

import { useActionState } from "react";
import { redefinirSenha } from "@/lib/actions/redefinicao";

export function RedefinirForm({ codigo }: { codigo: string }) {
  const [state, formAction, pending] = useActionState(redefinirSenha.bind(null, codigo), undefined);
  return (
    <form action={formAction}>
      <div className="form-group">
        <label htmlFor="senha">Senha nova</label>
        <input type="password" id="senha" name="senha" placeholder="Pelo menos 8 caracteres" required minLength={8} autoComplete="new-password" />
      </div>
      <div className="form-group">
        <label htmlFor="confirma">Repita a senha</label>
        <input type="password" id="confirma" name="confirma" placeholder="Digite de novo" required minLength={8} autoComplete="new-password" />
      </div>
      {state?.error && <p className="login-error">{state.error}</p>}
      <button className="btn-login" type="submit" disabled={pending}>
        {pending ? "Salvando..." : "Salvar nova senha"}
      </button>
    </form>
  );
}
