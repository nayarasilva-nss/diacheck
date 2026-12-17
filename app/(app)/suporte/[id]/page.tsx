import Link from "next/link";
import { enderecoDoArquivo } from "@/lib/arquivos";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { obterTicket } from "@/lib/data/suporte";
import { mudarStatusTicket } from "@/lib/actions/suporte";
import { CATEGORIAS, STATUS_LABEL, isMaster } from "@/lib/suporte";
import { ResponderForm } from "./Conversa";

function quando(d: Date) {
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}

export default async function ChamadoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ticketId = Number(id);
  const user = await getCurrentUser();
  const t = ticketId ? await obterTicket(ticketId, user) : null;
  if (!t) notFound();
  const master = isMaster(user);

  return (
    <>
      <div className="page-topbar">
        <Link href="/suporte" className="btn-small">‹ Suporte</Link>
        <span className={`modelo-badge ticket-${t.status}`}>{STATUS_LABEL[t.status]}</span>
      </div>

      <h2 style={{ margin: "10px 0 4px" }}>
        <span className="modelo-usuario">#{t.id}</span> {t.assunto}
      </h2>
      <div className="modelo-badges sem-recuo" style={{ marginBottom: 14 }}>
        <span className="modelo-badge">{CATEGORIAS[t.categoria] ?? t.categoria}</span>
        <span className="modelo-badge">{t.userName} · {t.organizationName}</span>
        {t.openedById !== t.userId && <span className="modelo-badge">aberto por {t.openedByName}</span>}
        <span className="modelo-badge">{quando(t.createdAt)}</span>
      </div>

      {master && (
        <div className="ticket-acoes">
          {(["aberto", "em-andamento", "resolvido"] as const)
            .filter((s) => s !== t.status)
            .map((s) => (
              <form action={mudarStatusTicket} key={s}>
                <input type="hidden" name="ticketId" value={t.id} />
                <input type="hidden" name="status" value={s} />
                <button className={s === "resolvido" ? "btn-save" : "btn-small"} type="submit">
                  {s === "resolvido" ? "Marcar como resolvido" : s === "aberto" ? "Reabrir" : "Em andamento"}
                </button>
              </form>
            ))}
        </div>
      )}

      <div className="ticket-conversa">
        <div className="ticket-msg dele">
          <div className="ticket-msg-topo">
            <strong>{t.openedByName}</strong> <span>{quando(t.createdAt)}</span>
          </div>
          <p>{t.descricao}</p>
          {t.photoUrl && (
            <a href={enderecoDoArquivo(t.photoUrl)} target="_blank" rel="noopener noreferrer">Ver foto anexada</a>
          )}
        </div>
        {t.mensagens.map((m) => (
          <div key={m.id} className={`ticket-msg ${m.authorProfile === "master" ? "suporte" : "dele"}`}>
            <div className="ticket-msg-topo">
              <strong>{m.authorProfile === "master" ? `${m.authorName} · Suporte` : m.authorName}</strong>{" "}
              <span>{quando(m.createdAt)}</span>
            </div>
            <p>{m.body}</p>
          </div>
        ))}
      </div>

      <ResponderForm ticketId={t.id} resolvido={t.status === "resolvido"} master={master} />
    </>
  );
}
