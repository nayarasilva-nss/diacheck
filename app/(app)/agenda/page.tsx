import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/dal";
import { agendaVisivel, ocorrencias, opcoesDaAgenda, type EventoAgenda } from "@/lib/data/agenda";
import { alcancesPermitidos, podeMexer, REPETE_LABEL, somarDias, type Repete } from "@/lib/agenda";
import { excluirCompromisso } from "@/lib/actions/agenda";
import { todayISO } from "@/lib/date-utils";
import { diaDaSemana } from "@/lib/escala";
import { diasEspeciais } from "@/lib/feriados";
import { CompromissoForm } from "./CompromissoForm";

const formatar = (iso: string, opcoes: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { ...opcoes, timeZone: "UTC" });

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ mes?: string; dia?: string }> }) {
  const user = await getCurrentUser();
  const params = await searchParams;
  const hoje = todayISO();
  const dia = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(params.dia ?? "") ? params.dia! : null;
  const mes = dia?.slice(0, 7) ?? (/^\d{4}-(0[1-9]|1[0-2])$/.test(params.mes ?? "") ? params.mes! : hoje.slice(0, 7));
  const [ano, m] = mes.split("-").map(Number);
  const primeiro = `${mes}-01`;
  const ultimo = `${mes}-${String(new Date(Date.UTC(ano, m, 0)).getUTCDate()).padStart(2, "0")}`;
  const vizinho = (n: number) => new Date(Date.UTC(ano, m - 1 + n, 1)).toISOString().slice(0, 7);
  const escolhido = dia ?? (mes === hoje.slice(0, 7) ? hoje : primeiro);

  const eventos = await agendaVisivel(user);
  const noMes = ocorrencias(eventos, primeiro, ultimo);
  const doDia = ocorrencias(eventos, escolhido, escolhido);
  const proximos = ocorrencias(eventos, somarDias(hoje, 1), somarDias(hoje, 30)).slice(0, 12);
  const feriados = diasEspeciais(ano);
  const alcances = alcancesPermitidos(user.profile);
  const opcoes = alcances.length > 1 ? await opcoesDaAgenda(user) : { pessoas: [], unidades: [] };

  const cartao = ({ dia: quando, evento: e }: { dia: string; evento: EventoAgenda }, mostrarDia = false) => (
    <article className="agenda-item" key={`${e.id}-${quando}`}>
      <div className="agenda-hora">
        {mostrarDia && <Link href={`/agenda?dia=${quando}`}>{formatar(quando, { day: "2-digit", month: "2-digit" })}</Link>}
        <strong>{e.hora ?? "Dia todo"}</strong>
      </div>
      <div className="agenda-texto">
        <h3>{e.titulo}</h3>
        <p>
          {[e.local, e.alcance === "todos" ? "Empresa toda" : e.alcance === "unidade" ? e.unidade : e.alcance === "eu" ? "Só para mim" : e.nomes.join(", "), e.repete !== "nao" ? REPETE_LABEL[e.repete as Repete] : ""]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {e.detalhe && <p className="agenda-detalhe">{e.detalhe}</p>}
        {e.createdById !== user.id && <p className="agenda-detalhe">Marcado por {e.criador}</p>}
        {!mostrarDia && podeMexer(e, user) && (
          <details className="agenda-editar">
            <summary>Editar ou excluir</summary>
            <CompromissoForm alcances={alcances} pessoas={opcoes.pessoas} unidades={opcoes.unidades} dia={escolhido} evento={e} />
            <form action={excluirCompromisso}>
              <input type="hidden" name="id" value={e.id} />
              <button className="btn btn-secondary" type="submit">{e.repete === "nao" ? "Excluir" : "Excluir todas as repetições"}</button>
            </form>
          </details>
        )}
      </div>
    </article>
  );

  return (
    <div className="agenda">
      <h1 className="page-title">Agenda</h1>

      <div className="agenda-mes">
        <Link className="pill" href={`/agenda?mes=${vizinho(-1)}`} aria-label="Mês anterior">‹</Link>
        <h2>{formatar(primeiro, { month: "long", year: "numeric" })}</h2>
        <Link className="pill" href={`/agenda?mes=${vizinho(1)}`} aria-label="Próximo mês">›</Link>
      </div>

      <div className="agenda-grade">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i} className="agenda-semana">{d}</span>)}
        {Array.from({ length: diaDaSemana(primeiro) }, (_, i) => <span key={`v${i}`} />)}
        {Array.from({ length: Number(ultimo.slice(8)) }, (_, i) => {
          const d = `${mes}-${String(i + 1).padStart(2, "0")}`;
          const qtd = noMes.filter((o) => o.dia === d).length;
          const feriado = feriados.get(d);
          return (
            <Link
              key={d}
              href={`/agenda?dia=${d}`}
              scroll={false}
              className={["agenda-dia", d === hoje && "hoje", d === escolhido && "escolhido", feriado?.tipo === "feriado" && "feriado"].filter(Boolean).join(" ")}
              aria-label={`${formatar(d, { day: "numeric", month: "long" })}${feriado ? `, ${feriado.nome}` : ""}${qtd ? `, ${qtd} compromisso${qtd > 1 ? "s" : ""}` : ""}`}
              aria-current={d === escolhido ? "date" : undefined}
            >
              {i + 1}
              {qtd > 0 && <span className="agenda-marca">{qtd}</span>}
            </Link>
          );
        })}
      </div>

      <section>
        <h2 className="rotina-sec">{formatar(escolhido, { weekday: "long", day: "numeric", month: "long" })}</h2>
        {feriados.has(escolhido) && <p className="items-count">{feriados.get(escolhido)!.nome}</p>}
        {doDia.length === 0 && <p className="rotina-vazio">Nada marcado neste dia.</p>}
        {doDia.map((o) => cartao(o))}
        <details className="rotina-card">
          <summary>+ Novo compromisso</summary>
          <CompromissoForm key={escolhido} alcances={alcances} pessoas={opcoes.pessoas} unidades={opcoes.unidades} dia={escolhido} />
        </details>
      </section>

      {proximos.length > 0 && (
        <section>
          <h2 className="rotina-sec">Próximos 30 dias</h2>
          {proximos.map((o) => cartao(o, true))}
        </section>
      )}
    </div>
  );
}
