"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CATEGORIAS, STATUS_LABEL } from "@/lib/suporte";
import { NovoTicketForm } from "./NovoTicketForm";

type Ticket = {
  id: number;
  assunto: string;
  categoria: string;
  status: string;
  updatedAt: string;
  userId: number;
  userName: string;
  organizationName: string;
  openedById: number;
  openedByName: string;
};
type Pessoa = { id: number; name: string; organizationName: string };

function quando(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}

export function SuporteBoard({
  tickets,
  master,
  organizationId,
  pessoas,
}: {
  tickets: Ticket[];
  master: boolean;
  organizationId: number;
  pessoas?: Pessoa[];
}) {
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<"abertos" | "resolvidos" | "todos">("abertos");
  const [empresa, setEmpresa] = useState("");
  const [criando, setCriando] = useState(false);

  const empresas = useMemo(
    () => [...new Set(tickets.map((t) => t.organizationName))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [tickets],
  );
  const abertos = tickets.filter((t) => t.status !== "resolvido").length;

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return tickets.filter((t) => {
      if (situacao === "abertos" && t.status === "resolvido") return false;
      if (situacao === "resolvidos" && t.status !== "resolvido") return false;
      if (empresa && t.organizationName !== empresa) return false;
      return !q || t.assunto.toLowerCase().includes(q) || t.userName.toLowerCase().includes(q) || `#${t.id}` === q;
    });
  }, [tickets, busca, situacao, empresa]);

  return (
    <div className="modelos-board">
      <div className="modelos-toolbar">
        <input
          id="suporteBusca"
          type="search"
          className="modelos-busca"
          placeholder={master ? "Buscar assunto, pessoa ou número" : "Buscar nos meus chamados"}
          aria-label="Buscar chamado"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        {master && empresas.length > 1 && (
          <select id="suporteEmpresa" aria-label="Filtrar por empresa" value={empresa} onChange={(e) => setEmpresa(e.target.value)}>
            <option value="">Todas as empresas</option>
            {empresas.map((e) => (
              <option key={e} value={e}>{e}</option>
            ))}
          </select>
        )}
        <div className="filter-pills" role="group" aria-label="Situação">
          {([["abertos", `Abertos · ${abertos}`], ["resolvidos", "Resolvidos"], ["todos", "Todos"]] as const).map(([k, l]) => (
            <button key={k} type="button" className={`pill${situacao === k ? " active" : ""}`} aria-pressed={situacao === k} onClick={() => setSituacao(k)}>
              {l}
            </button>
          ))}
        </div>
        <button className="btn-add modelos-novo" type="button" onClick={() => setCriando((v) => !v)}>
          {criando ? "Fechar" : master ? "+ Abrir chamado" : "+ Pedir ajuda"}
        </button>
      </div>

      {criando && <NovoTicketForm organizationId={organizationId} pessoas={pessoas} onCancel={() => setCriando(false)} />}

      <p className="items-count modelos-resumo">
        {lista.length} {lista.length === 1 ? "chamado" : "chamados"}
        {(busca || empresa) && (
          <button type="button" className="link-btn" onClick={() => { setBusca(""); setEmpresa(""); }}>
            Limpar filtros
          </button>
        )}
      </p>

      {lista.length === 0 && (
        <div className="today-card">
          <p className="items-count">
            {tickets.length === 0
              ? master
                ? "Nenhum chamado ainda."
                : "Você ainda não pediu ajuda. Se algo não funcionar ou tiver dúvida, use “+ Pedir ajuda”."
              : "Nenhum chamado com esses filtros."}
          </p>
        </div>
      )}

      {lista.map((t) => (
        <Link key={t.id} href={`/suporte/${t.id}`} className="modelo-card ticket-card">
          <div className="modelo-card-topo">
            <div className="modelo-card-titulo static">
              <span className="modelo-usuario">#{t.id}</span>
              <span className="modelo-nome">{t.assunto}</span>
            </div>
            <span className={`modelo-badge ticket-${t.status}`}>{STATUS_LABEL[t.status]}</span>
          </div>
          <div className="modelo-badges sem-recuo">
            <span className="modelo-badge">{CATEGORIAS[t.categoria] ?? t.categoria}</span>
            {master && <span className="modelo-badge">{t.userName} · {t.organizationName}</span>}
            {t.openedById !== t.userId && <span className="modelo-badge">aberto por {t.openedByName}</span>}
            <span className="modelo-badge">atualizado {quando(t.updatedAt)}</span>
          </div>
        </Link>
      ))}
    </div>
  );
}
