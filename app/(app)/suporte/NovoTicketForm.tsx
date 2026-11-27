"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { criarTicket } from "@/lib/actions/suporte";
import { CATEGORIAS } from "@/lib/suporte";

type Pessoa = { id: number; name: string; organizationName: string };

export function NovoTicketForm({
  organizationId,
  pessoas,
  onCancel,
}: {
  organizationId: number;
  // Só o master recebe a lista: ele pode abrir o chamado em nome de alguém.
  pessoas?: Pessoa[];
  onCancel: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | undefined>();
  const [foto, setFoto] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [isPending, startTransition] = useTransition();
  const ocupado = enviando || isPending;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    setError(undefined);

    if (foto) {
      if (foto.size > 10 * 1024 * 1024) {
        setError("Essa foto tem mais de 10MB. Tente uma menor.");
        return;
      }
      setEnviando(true);
      try {
        const blob = await upload(`org-${organizationId}/suporte/${Date.now()}-${foto.name}`, foto, {
          access: "public",
          handleUploadUrl: "/api/upload",
        });
        fd.set("photoUrl", blob.url);
      } catch (e) {
        setEnviando(false);
        setError(`Não consegui enviar a foto: ${e instanceof Error ? e.message : "verifique a conexão"}.`);
        return;
      }
      setEnviando(false);
    }

    startTransition(async () => {
      const r = await criarTicket(undefined, fd);
      if (r?.error) setError(r.error);
      else if (r?.id) router.push(`/suporte/${r.id}`);
    });
  }

  return (
    <form className="inline-form" onSubmit={onSubmit}>
      <h4>Novo chamado</h4>

      {pessoas && (
        <div className="form-group">
          <label htmlFor="tkEmNomeDe">Abrir em nome de</label>
          <select id="tkEmNomeDe" name="emNomeDe" defaultValue="">
            <option value="">Eu mesma</option>
            {pessoas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.organizationName}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="form-group">
        <label htmlFor="tkCategoria">Sobre o quê</label>
        <select id="tkCategoria" name="categoria" defaultValue="erro">
          {Object.entries(CATEGORIAS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div className="form-group">
        <label htmlFor="tkAssunto">Assunto</label>
        <input id="tkAssunto" name="assunto" maxLength={160} placeholder="Ex.: Não consigo marcar a tarefa de abertura" required />
      </div>
      <div className="form-group">
        <label htmlFor="tkDescricao">O que aconteceu</label>
        <textarea
          id="tkDescricao"
          name="descricao"
          rows={5}
          placeholder="Conte em qual tela estava, o que tentou fazer e o que apareceu."
          required
        />
      </div>
      <div className="form-group">
        <label htmlFor="tkFoto">Foto ou print da tela (opcional)</label>
        <input id="tkFoto" type="file" accept="image/*" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
      </div>

      {error && <p className="login-error">{error}</p>}
      <div className="inline-form-buttons">
        <button type="button" className="btn-cancel" onClick={onCancel}>
          Cancelar
        </button>
        <button className="btn-save" type="submit" disabled={ocupado}>
          {enviando ? "Enviando foto..." : isPending ? "Abrindo..." : "Abrir chamado"}
        </button>
      </div>
    </form>
  );
}
