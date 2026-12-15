"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { salvarCompromisso, type AgendaState } from "@/lib/actions/agenda";
import { REPETE_LABEL, type Alcance } from "@/lib/agenda";

const ALCANCE_LABEL: Record<Alcance, string> = { pessoas: "Pessoas que eu escolher", unidade: "Uma unidade inteira", todos: "A empresa toda", eu: "Só para mim" };

type Props = {
  alcances: Alcance[];
  pessoas: { id: number; name: string }[];
  unidades: { id: number; name: string }[];
  dia: string;
  evento?: { id: number; titulo: string; date: string; hora: string | null; local: string; detalhe: string; repete: string; alcance: string; unitId: number | null; pessoas: number[] };
};

export function CompromissoForm({ alcances, pessoas, unidades, dia, evento }: Props) {
  const [state, action, pending] = useActionState<AgendaState, FormData>(salvarCompromisso, undefined);
  const [alcance, setAlcance] = useState<string>(evento?.alcance ?? alcances[0]);
  const ref = useRef<HTMLFormElement>(null);
  // Um compromisso novo salvo deixa o formulário limpo para o próximo.
  useEffect(() => {
    if (state?.ok && !evento) ref.current?.reset();
  }, [state, evento]);
  const id = (campo: string) => `${campo}-${evento?.id ?? "novo"}`;

  return (
    <form
      ref={ref}
      className="agenda-form"
      // Enviando por aqui, o React não limpa os campos quando o salvamento dá erro.
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const dados = new FormData(form);
        startTransition(() => action(dados));
      }}
    >
      {evento && <input type="hidden" name="id" value={evento.id} />}
      <div className="form-group">
        <label htmlFor={id("titulo")}>O que é</label>
        <input id={id("titulo")} name="titulo" required maxLength={160} placeholder="Ex.: Reunião com os gerentes" defaultValue={evento?.titulo} />
      </div>
      <div className="agenda-linha">
        <div className="form-group">
          <label htmlFor={id("date")}>Data</label>
          <input id={id("date")} type="date" name="date" required defaultValue={evento?.date ?? dia} />
        </div>
        <div className="form-group">
          <label htmlFor={id("hora")}>Horário (opcional)</label>
          <input id={id("hora")} type="time" name="hora" defaultValue={evento?.hora ?? ""} />
        </div>
        <div className="form-group">
          <label htmlFor={id("repete")}>Repete</label>
          <select id={id("repete")} name="repete" defaultValue={evento?.repete ?? "nao"}>
            {Object.entries(REPETE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>
      <div className="form-group">
        <label htmlFor={id("local")}>Local (opcional)</label>
        <input id={id("local")} name="local" maxLength={160} defaultValue={evento?.local} />
      </div>
      <div className="form-group">
        <label htmlFor={id("detalhe")}>Observação (opcional)</label>
        <textarea id={id("detalhe")} name="detalhe" rows={3} defaultValue={evento?.detalhe} />
      </div>
      {alcances.length === 1 ? (
        <input type="hidden" name="alcance" value={alcances[0]} />
      ) : (
        <div className="form-group">
          <label htmlFor={id("alcance")}>Para quem</label>
          <select id={id("alcance")} name="alcance" value={alcance} onChange={(e) => setAlcance(e.target.value)}>
            {alcances.map((a) => <option key={a} value={a}>{ALCANCE_LABEL[a]}</option>)}
          </select>
        </div>
      )}
      {alcance === "unidade" && (
        <div className="form-group">
          <label htmlFor={id("unitId")}>Unidade</label>
          <select id={id("unitId")} name="unitId" defaultValue={evento?.unitId ?? unidades[0]?.id}>
            {unidades.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
      )}
      {alcance === "pessoas" && (
        <fieldset className="agenda-pessoas">
          <legend>Quem participa</legend>
          {pessoas.map((p) => (
            <label key={p.id}>
              <input type="checkbox" name="pessoas" value={p.id} defaultChecked={evento?.pessoas.includes(p.id)} /> {p.name}
            </label>
          ))}
        </fieldset>
      )}
      {state?.error && <p className="login-error">{state.error}</p>}
      {state?.ok && <p className="rotina-ok">Salvo na agenda.</p>}
      <button className="btn btn-primary" type="submit" disabled={pending}>{evento ? "Salvar" : "Marcar na agenda"}</button>
    </form>
  );
}
