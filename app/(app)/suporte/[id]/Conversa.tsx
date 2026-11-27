"use client";

import { useState, useTransition } from "react";
import { responderTicket } from "@/lib/actions/suporte";

export function ResponderForm({ ticketId, resolvido, master }: { ticketId: number; resolvido: boolean; master: boolean }) {
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [isPending, startTransition] = useTransition();

  function enviar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData();
    fd.set("ticketId", String(ticketId));
    fd.set("body", texto);
    startTransition(async () => {
      const r = await responderTicket(undefined, fd);
      if (r?.error) setError(r.error);
      else {
        setError(undefined);
        setTexto("");
      }
    });
  }

  return (
    <form className="inline-form" onSubmit={enviar}>
      <div className="form-group">
        <label htmlFor="tkResposta">{resolvido && !master ? "Ainda precisa de ajuda? Escreva aqui para reabrir" : "Responder"}</label>
        <textarea id="tkResposta" rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} required />
      </div>
      {error && <p className="login-error">{error}</p>}
      <div className="inline-form-buttons">
        <button className="btn-save" type="submit" disabled={isPending || !texto.trim()}>
          {isPending ? "Enviando..." : resolvido && !master ? "Reabrir com esta mensagem" : "Enviar"}
        </button>
      </div>
    </form>
  );
}
