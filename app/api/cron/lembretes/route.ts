import { and, eq, inArray, isNotNull, lte, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { organizations } from "@/lib/db/schema";
import { getPendenciasDoDia } from "@/lib/data/painel";
import { enviarPushUmaVez, limparControleDePush } from "@/lib/push";
import { fechamentosDia, planoAcoes, planosAcao, pushInscricoes, rotinasPessoais, users } from "@/lib/db/schema";
import { getMinhasRotinas } from "@/lib/data/rotinas";
import { minutesIntoChecklistDay } from "@/lib/checklist-scoring";
import { checklistDayISO, todayISO } from "@/lib/date-utils";
import { eventosDaEmpresa, ocorrencias } from "@/lib/data/agenda";
import { podeVer, somarDias } from "@/lib/agenda";

/**
 * Lembretes de checklist por push, chamados a cada ~10 minutos por um
 * agendador externo (GitHub Actions) com `Authorization: Bearer CRON_SECRET`.
 * Cada aviso sai uma vez só por pessoa, checklist e dia.
 */
const ANTES_DO_PRAZO = 30; // minutos
const HORA_FECHAR_DIA = 23 * 60 + 30; // 23:30 (Brasília); o dia de checklist só vira às 02:00
const ATRASO_MAXIMO = 120; // não avisa atraso de mais de 2 h (já passou da hora de lembrar)

export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return new Response("Não autorizado", { status: 401 });
  }

  let prazo = 0;
  let atraso = 0;
  // Só empresas ativas: suspensas e pendentes não recebem avisos.
  const orgs = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.status, "active"));
  for (const org of orgs) {
    for (const p of await getPendenciasDoDia(org.id)) {
      const hora = p.deadlineTime.slice(0, 5);
      const base = `${p.typeName}:${p.date}`.slice(0, 100);
      if (p.minutosParaPrazo > 0 && p.minutosParaPrazo <= ANTES_DO_PRAZO) {
        if (await enviarPushUmaVez(p.userId, `prazo:${base}`, { titulo: "Checklist perto do prazo", corpo: `${p.typeName} vence às ${hora}.`, url: "/hoje", tag: `prazo-${base}` })) prazo++;
      } else if (p.minutosParaPrazo <= 0 && -p.minutosParaPrazo <= ATRASO_MAXIMO) {
        if (await enviarPushUmaVez(p.userId, `atraso:${base}`, { titulo: "Checklist atrasado", corpo: `${p.typeName} era até às ${hora}.`, url: "/hoje", tag: `atraso-${base}` })) atraso++;
      }
    }
  }

  // Rotinas pessoais com lembrete: avisa na hora marcada (até 2 h depois), se ainda houver item por fazer.
  let rotinas = 0;
  const comLembrete = await db.select({ userId: rotinasPessoais.userId }).from(rotinasPessoais).where(isNotNull(rotinasPessoais.lembreteHora));
  const hoje = checklistDayISO();
  const agora = minutesIntoChecklistDay(new Date());
  for (const userId of new Set(comLembrete.map((r) => r.userId))) {
    for (const r of await getMinhasRotinas(userId)) {
      if (!r.aplicaHoje || !r.lembreteHora || r.itens.every((i) => i.feito)) continue;
      const [h, m] = r.lembreteHora.split(":").map(Number);
      const hora = h < 2 ? h * 60 + m + 24 * 60 : h * 60 + m; // vira o dia às 02:00
      const passou = agora - hora;
      if (passou >= 0 && passou <= ATRASO_MAXIMO) {
        const faltam = r.itens.filter((i) => !i.feito).length;
        if (await enviarPushUmaVez(userId, `rotina:${r.id}:${hoje}`, { titulo: r.nome, corpo: `Faltam ${faltam} ${faltam === 1 ? "item" : "itens"} da sua rotina.`, url: "/rotinas", tag: `rotina-${r.id}` })) rotinas++;
      }
    }
  }

  // Planos de ação (PDCA): ação que vence hoje ou venceu, e plano com a data de verificar chegando.
  let acoesAvisadas = 0;
  let verificacoes = 0;
  if (agora >= 8 * 60) {
    const vencendo = await db
      .select({ id: planoAcoes.id, descricao: planoAcoes.descricao, responsavelId: planoAcoes.responsavelId, prazo: planoAcoes.prazo })
      .from(planoAcoes)
      .innerJoin(planosAcao, eq(planosAcao.id, planoAcoes.planoId))
      .where(and(ne(planoAcoes.status, "feita"), ne(planosAcao.etapa, "encerrado"), lte(planoAcoes.prazo, hoje)));
    for (const a of vencendo) {
      const atrasada = a.prazo < hoje;
      if (await enviarPushUmaVez(a.responsavelId, atrasada ? `acao-atraso:${a.id}` : `acao-hoje:${a.id}`, { titulo: atrasada ? "Ação atrasada" : "Ação vence hoje", corpo: a.descricao.slice(0, 120), url: "/planos-de-acao", tag: `acao-${a.id}` })) acoesAvisadas++;
    }
    const paraVerificar = await db
      .select({ id: planosAcao.id, titulo: planosAcao.titulo, criadoPorId: planosAcao.criadoPorId })
      .from(planosAcao)
      .where(and(inArray(planosAcao.etapa, ["do", "check"]), isNotNull(planosAcao.verificarEm), lte(planosAcao.verificarEm, hoje)));
    for (const p of paraVerificar) {
      if (await enviarPushUmaVez(p.criadoPorId, `plano-verificar:${p.id}`, { titulo: "Hora de verificar o plano de ação", corpo: p.titulo, url: `/planos-de-acao/${p.id}`, tag: `plano-${p.id}` })) verificacoes++;
    }
  }

  // Fim do turno: lembra gerentes e líderes (com aviso ativado) de fechar o dia, se ainda não fecharam.
  let fechar = 0;
  if (agora >= HORA_FECHAR_DIA && agora - HORA_FECHAR_DIA <= ATRASO_MAXIMO) {
    const candidatos = await db
      .select({ id: users.id })
      .from(users)
      .innerJoin(pushInscricoes, eq(pushInscricoes.userId, users.id))
      .where(and(inArray(users.profile, ["gerente", "lider"]), isNotNull(users.unitId)));
    const jaFecharam = new Set((await db.select({ userId: fechamentosDia.userId }).from(fechamentosDia).where(eq(fechamentosDia.date, hoje))).map((f) => f.userId));
    for (const id of new Set(candidatos.map((c) => c.id))) {
      if (jaFecharam.has(id)) continue;
      if (await enviarPushUmaVez(id, `fechar-dia:${hoje}`, { titulo: "Hora de fechar o dia", corpo: "Veja o resumo do dia e feche o turno.", url: "/resumo-do-dia", tag: "fechar-dia" })) fechar++;
    }
  }
  // Agenda: um aviso na véspera (a partir das 18h) e outro uma hora antes; sem horário, às 8h do dia.
  let compromissos = 0;
  const dia = todayISO();
  const amanha = somarDias(dia, 1);
  const minutos = minutesIntoChecklistDay(new Date()) % (24 * 60);
  for (const org of orgs) {
    const eventos = await eventosDaEmpresa(org.id);
    if (eventos.length === 0) continue;
    const gente = await db.select({ id: users.id, profile: users.profile, unitId: users.unitId }).from(users).where(eq(users.organizationId, org.id));
    for (const { dia: quando, evento: e } of ocorrencias(eventos, dia, amanha)) {
      const [h, m] = (e.hora ?? "08:00").split(":").map(Number);
      const faltam = h * 60 + m - minutos;
      let aviso: { chave: string; titulo: string } | null = null;
      if (quando === amanha && minutos >= 18 * 60) aviso = { chave: "vespera", titulo: "Amanhã na agenda" };
      else if (quando === dia && (e.hora ? faltam > 0 && faltam <= 60 : minutos >= 8 * 60)) aviso = { chave: "hoje", titulo: e.hora ? "Daqui a pouco" : "Hoje na agenda" };
      if (!aviso) continue;
      // Gestor vê tudo, mas só é lembrado do que é dele (criou, foi chamado ou é da empresa toda).
      const destino = gente.filter((u) => podeVer(e, { ...u, profile: "lider" }));
      for (const u of destino) {
        if (await enviarPushUmaVez(u.id, `agenda-${aviso.chave}:${e.id}:${quando}`, { titulo: aviso.titulo, corpo: `${e.titulo}${e.hora ? ` às ${e.hora}` : ""}`, url: `/agenda?dia=${quando}`, tag: `agenda-${e.id}` })) compromissos++;
      }
    }
  }

  // De vez em quando (≈ a cada 8 h), limpa o controle de avisos com mais de 60 dias.
  let limpos = 0;
  if (Math.random() < 0.02) limpos = await limparControleDePush().catch(() => 0);

  // Batimento: a Plataforma mostra há quanto tempo o job rodou pela última vez.
  await db.execute(sql`insert into limites_acesso (chave, contagem, expira_em) values (${"cron:lembretes"}, 1, now())
    on conflict (chave) do update set contagem = limites_acesso.contagem + 1, expira_em = now()`).catch(() => {});

  const resumo = { ok: true, compromissos, prazo, atraso, rotinas, fechar, acoesAvisadas, verificacoes, limpos };
  console.log("lembretes:", JSON.stringify(resumo));
  return Response.json(resumo);
}
