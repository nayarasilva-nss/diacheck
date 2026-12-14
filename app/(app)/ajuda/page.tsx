import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/dal";
import { isGestorProfile } from "@/lib/auth/profile";

// Manual do app. Ao mudar uma função de tela, ajuste o texto aqui também.
type Topico = { titulo: string; onde?: { href: string; label: string }; passos: string[]; quem?: string };
type Secao = { id: string; titulo: string; intro?: string; topicos: Topico[] };

const COMECO: Secao = {
  id: "comeco",
  titulo: "Primeiros passos",
  topicos: [
    { titulo: "Colocar o DiaCheck na tela do celular", passos: ["No iPhone: abra diacheck.app.br no Safari, toque em Compartilhar e em Adicionar à Tela de Início.", "No Android: abra no Chrome, toque no menu ⋮ e em Adicionar à tela inicial."] },
    { titulo: "Ativar as notificações", passos: ["No celular, toque em Mais e, em Avisos, ative as notificações.", "Sem isso você não recebe aviso de resposta do suporte nem os demais alertas."] },
    { titulo: "Como se mover pelo app", passos: ["Na barra de baixo: Hoje, Checklists, Diário e Mais.", "O botão + registra rápido uma anomalia, um pedido ou um lançamento (o que aparece depende da sua função).", "Em Mais ficam as outras telas. Você só vê o que vale para o seu acesso."] },
  ],
};

const DIA: Secao = {
  id: "dia",
  titulo: "O dia a dia",
  topicos: [
    { titulo: "Hoje", onde: { href: "/hoje", label: "Abrir Hoje" }, passos: ["É a tela inicial: mostra o que está pendente no seu dia."] },
    { titulo: "Fazer um checklist", onde: { href: "/checklist", label: "Abrir Checklists" }, passos: ["Abra o checklist e toque no círculo de cada tarefa feita. Toque de novo para desmarcar.", "Tarefa com foto obrigatória: tire a foto e toque em Concluir.", "N/A: use quando a tarefa não é sua responsabilidade naquele dia. Ela sai da conta: não soma nem desconta.", "Algumas tarefas só são marcadas depois que o app confere o diário de bordo, a requisição de insumos ou a contagem do estoque.", "Às vezes um checklist só libera depois de outro (o fechamento depois da abertura, por exemplo).", "Se houver horário-limite, concluir depois dele reduz a nota de pontualidade. O dia do checklist vira às 2h da manhã."] },
    { titulo: "Diário de bordo", onde: { href: "/diario-de-bordo", label: "Abrir o diário" }, quem: "Líderes e gerentes registram.", passos: ["Ao fim do turno, registre como foi, o principal desvio, as decisões e as pendências.", "As pendências em aberto ficam visíveis para a liderança seguinte."] },
    { titulo: "Anomalias", onde: { href: "/anomalias", label: "Abrir Anomalias" }, passos: ["Registre quando algo sair do normal: quem relata, setores envolvidos e se houve consequência imediata.", "Uma anomalia pode virar um plano de ação."] },
    { titulo: "Planos de ação", onde: { href: "/planos-de-acao", label: "Abrir Planos de ação" }, passos: ["Seguem o ciclo PDCA: planejar, executar, verificar e agir.", "Em Minhas ações está o que foi atribuído a você, com prazo."] },
    { titulo: "Minhas rotinas", onde: { href: "/rotinas", label: "Abrir rotinas" }, passos: ["Listas só suas, que ninguém mais vê.", "Escreva um item por linha, escolha os dias (nenhum marcado = todos) e, se quiser, um horário de lembrete."] },
    { titulo: "Resumo do dia e Minha evolução", onde: { href: "/resumo-do-dia", label: "Abrir o resumo" }, passos: ["O resumo mostra o que foi feito e o que segue para amanhã.", "Na evolução, um dia conta quando você faz tudo o que era esperado. Folga não quebra a sequência."] },
    { titulo: "Cobrindo outra unidade", quem: "Aparece para quem pode cobrir.", passos: ["No menu, escolha a unidade em que você está hoje. O que você marcar conta para essa unidade."] },
  ],
};

const PEDIDOS: Secao = {
  id: "pedidos",
  titulo: "Pedidos, estoque e caixa",
  intro: "Estoque, contagem e caixa só aparecem quando a unidade está ligada ao ERP.",
  topicos: [
    { titulo: "Requisições", onde: { href: "/requisicoes", label: "Abrir Requisições" }, passos: ["Interna: pedido de itens ao estoque. Qualquer pessoa da operação pode fazer.", "Externa: pedido de compra, feito por gerente ou gestor.", "Quem confere separa o pedido, e a unidade confirma o recebimento."] },
    { titulo: "Solicitações", onde: { href: "/solicitacoes", label: "Abrir Solicitações" }, passos: ["Para item avulso, como um rádio ou uma lâmpada. Passa por aprovação antes da compra."] },
    { titulo: "Estoque e Contagem", passos: ["Estoque mostra o saldo da unidade e os alertas (sem estoque, abaixo do mínimo, perto de vencer). É só leitura.", "Contagem é onde você conta os itens. Ela é às cegas: o saldo esperado não aparece."] },
    { titulo: "Fechamento de caixa", quem: "Líderes, gerentes e gestores.", passos: ["Escolha o dia e o caixa, informe o que foi recebido e as saídas, e envie.", "Depois de conferido pelo financeiro, a correção é feita com o financeiro."] },
    { titulo: "Perdas", onde: { href: "/perdas", label: "Abrir Perdas" }, passos: ["Lance filetagem de pescado, resto ingesta, quebra de utensílios e pedidos com erro, conforme a sua função."] },
    { titulo: "Formulários", passos: ["Registros próprios da empresa. Aparecem no menu quando existe algum ativo."] },
  ],
};

const ACOMPANHAR: Secao = {
  id: "acompanhar",
  titulo: "Acompanhamento e consulta",
  topicos: [
    { titulo: "Relatórios e Histórico", onde: { href: "/historico", label: "Abrir o histórico" }, passos: ["Relatórios mostra o dia ou um período. Histórico mostra cada checklist respondido, com horário, fotos e PDF."] },
    { titulo: "Escala", passos: ["Mostra as folgas do mês. F = folga. No dia de folga a pessoa não é cobrada nos checklists."] },
    { titulo: "Fichas e POPs", onde: { href: "/documentos", label: "Abrir Fichas e POPs" }, passos: ["Fichas técnicas e procedimentos para consultar durante o trabalho."] },
  ],
};

const GESTAO: Secao = {
  id: "gestao",
  titulo: "Montar a estrutura (gestor)",
  intro: "Numa empresa nova, siga esta ordem: unidades, funções, usuários, modelos de checklist e escala. O resto pode vir depois.",
  topicos: [
    { titulo: "1. Unidades", onde: { href: "/gerenciar?tab=unidades", label: "Abrir Unidades" }, passos: ["Cadastre cada loja ou setor. Usuários, checklists e indicadores são separados por unidade."] },
    { titulo: "2. Funções", onde: { href: "/gerenciar?tab=funcoes", label: "Abrir Funções" }, passos: ["Crie os cargos (Gerente, Maître, Chefe de Cozinha…). É a função que decide quais checklists a pessoa recebe.", "Atenção ao renomear: algumas permissões dependem do nome, como as de Líder de Delivery e Líder de Estoque/Produção."] },
    { titulo: "3. Usuários", onde: { href: "/gerenciar?tab=usuarios", label: "Abrir Usuários" }, passos: ["Toque em + Novo usuário e preencha nome, usuário, senha, perfil, unidade e função.", "Perfis: Líder (opera o dia a dia), Gerente (também confere pedidos e pede compras), RH (anomalias, diário e planos de ação) e Gestor (administra tudo).", "Para transferir alguém, edite a unidade e a função dele."] },
    { titulo: "4. Modelos de checklist", onde: { href: "/gerenciar?tab=modelos", label: "Abrir Modelos" }, passos: ["+ Novo modelo: nome, diário ou semanal, função, horário-limite e tarefas. Use Colar lista para várias de uma vez.", "Marque as tarefas que exigem foto e, se precisar, os pré-requisitos.", "Versões por colaborador: entregue um modelo a alguém fora da função, tire tarefas ou acrescente as dele.", "Arquivar tira de uso e guarda o histórico. Deletar apaga junto o que já foi respondido.", "Também dá para montar tudo numa planilha e importar."] },
    { titulo: "5. Escala", onde: { href: "/gerenciar?tab=escala", label: "Abrir Escala" }, passos: ["Defina a data de início da escala. A folga fixa de cada pessoa fica no cadastro dela.", "Em + Lançar folga ou troca, registre um dia ou um período diferente do fixo."] },
    { titulo: "Auditoria", onde: { href: "/gerenciar?tab=auditoria", label: "Montar o modelo" }, passos: ["Monte as perguntas e os pesos em Gerenciar. Depois, em Auditorias, inicie a visita na unidade, sozinho ou em conjunto."] },
    { titulo: "Formulários", onde: { href: "/gerenciar?tab=formularios", label: "Abrir Formulários" }, passos: ["Crie campos próprios e escolha quem preenche. Só os ativos aparecem para a equipe."] },
    { titulo: "Catálogo, ERP e Marca", onde: { href: "/gerenciar?tab=catalogo", label: "Abrir o Catálogo" }, passos: ["Catálogo: os itens que podem ser pedidos.", "ERP: liga a empresa ao sistema de gestão, para estoque, contagem e caixa.", "Marca: logo e cor da empresa no app."] },
    { titulo: "Indicadores e Exportar", onde: { href: "/indicadores", label: "Abrir Indicadores" }, passos: ["Notas por unidade e pessoa: pontualidade, esforço e qualidade.", "Exportar registros baixa checklists e requisições em planilha."] },
    { titulo: "Sua função do dia", passos: ["Gestor não recebe checklist por padrão. Se for operar, escolha no menu a função em que vai atuar hoje."] },
  ],
};

const AJUDA: Secao = {
  id: "suporte",
  titulo: "Precisa de ajuda?",
  topicos: [
    { titulo: "Abrir um chamado", onde: { href: "/suporte", label: "Abrir Suporte" }, passos: ["Toque em Pedir ajuda, escolha o assunto e conte o que aconteceu. Pode anexar um print.", "A resposta fica em Suporte, e você recebe aviso no celular se as notificações estiverem ativas."] },
  ],
};

export default async function AjudaPage() {
  const user = await getCurrentUser();
  const secoes =
    user.profile === "rh"
      ? [COMECO, AJUDA]
      : [COMECO, ...(isGestorProfile(user.profile) ? [GESTAO] : []), DIA, PEDIDOS, ACOMPANHAR, AJUDA];

  return (
    <div className="ajuda">
      <h1 className="page-title">Como usar o DiaCheck</h1>
      <p className="page-subtitle">Toque num assunto para abrir. Algumas telas só aparecem conforme o seu acesso.</p>
      <nav className="ajuda-indice" aria-label="Seções">
        {secoes.map((s) => (
          <a key={s.id} className="pill" href={`#${s.id}`}>{s.titulo}</a>
        ))}
      </nav>
      {secoes.map((s) => (
        <section key={s.id} id={s.id} className="modelos-grupo">
          <h2 className="rotina-sec">{s.titulo}</h2>
          {s.intro && <p className="items-count">{s.intro}</p>}
          {s.topicos.map((t) => (
            <details key={t.titulo} className="modelo-card ajuda-topico">
              <summary>{t.titulo}</summary>
              <div className="modelo-detalhe">
                {t.quem && <p className="items-count">{t.quem}</p>}
                <ul>{t.passos.map((p) => <li key={p}>{p}</li>)}</ul>
                {/* Telas de gestão e de operação nem sempre valem para o RH */}
                {t.onde && user.profile !== "rh" && <Link href={t.onde.href} className="link-btn">{t.onde.label}</Link>}
              </div>
            </details>
          ))}
        </section>
      ))}
    </div>
  );
}
