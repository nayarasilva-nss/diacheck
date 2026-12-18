import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/dal";

// Manual do app. Ao mudar uma função de tela, ajuste o texto aqui também.
type Topico = { titulo: string; sobre: string; onde?: { href: string; label: string }; passos: string[]; quem?: string };
type Secao = { id: string; titulo: string; resumo: string; icone: string; intro?: string; dica: string; topicos: Topico[] };

const COMECO: Secao = {
  id: "comeco",
  dica: "Ative os avisos logo no primeiro acesso: é por eles que o DiaCheck lembra você.",
  resumo: "Instalar, avisos e menu",
  icone: "M5 12h14M13 6l6 6-6 6",
  titulo: "Primeiros passos",
  topicos: [
    {
      titulo: "Colocar o DiaCheck na tela do celular",
      sobre: "Fica com ícone, como qualquer aplicativo, e abre direto sem precisar digitar o endereço.",
      passos: [
        "No iPhone: abra diacheck.app.br no Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.",
        "No Android: abra no Chrome, toque no menu ⋮ e em Adicionar à tela inicial.",
        "Abra pelo ícone novo, entre com seu usuário e senha.",
        "Seu usuário e sua senha são pessoais. O que for marcado neles fica registrado no seu nome.",
        "Esqueceu a senha? Peça ao seu gestor: ele gera um link só seu (vale 24 horas e funciona uma vez). Abra o link no celular e escolha a senha nova; o gestor nunca vê a sua senha.",
        "Quando a senha é trocada, quem estava com a senha antiga é desconectado e precisa entrar de novo.",
        "Errou a senha várias vezes? Depois de 8 erros o acesso daquele usuário fica bloqueado por 15 minutos. Espere e tente de novo, ou peça ao gestor para trocar a senha.",
        "Senha nova tem pelo menos 8 caracteres e não pode ser uma senha comum (como 12345678) nem igual ao usuário. Senhas antigas continuam valendo.",
      ],
    },
    {
      titulo: "Ativar as notificações",
      sobre: "É o jeito de o app chamar você: checklist perto do prazo ou atrasado, avisos de anomalia e requisição, resposta do suporte e lembrete das suas rotinas.",
      passos: [
        "No celular, toque em Mais, na barra de baixo.",
        "Em Avisos, toque para ativar e escolha Permitir quando o celular perguntar.",
        "No iPhone, coloque o app na tela inicial antes: sem isso o aviso não chega.",
        "Se você recusou sem querer, libere as notificações do DiaCheck nos ajustes do celular.",
        "O aviso chegou com atraso, ou não chegou? Se o celular estava sem internet na hora, o app tenta de novo na rodada seguinte (a cada 10 minutos). Quem ativa o aviso depois ainda recebe os que estão dentro do prazo.",
        "Trocou de celular ou reinstalou o app? Ative o Aviso de novo: o aparelho antigo é removido sozinho quando para de responder.",
      ],
    },
    {
      titulo: "Como se mover pelo app",
      sobre: "A barra de baixo leva ao que você mais usa. O resto fica em Mais.",
      passos: [
        "Hoje: o que está pendente no seu dia.",
        "Checklists: suas listas diárias e semanais.",
        "Botão +: registra rápido uma anomalia, um pedido ou um lançamento. As opções dependem da sua função.",
        "Diário: o diário de bordo do turno.",
        "Mais: todas as outras telas, além do tema claro ou escuro, dos avisos e do botão Sair.",
        "Se uma tela deste guia não aparece para você, ela não faz parte do seu acesso.",
      ],
    },
  ],
};

const DIA: Secao = {
  id: "dia",
  dica: "Marque a tarefa na hora em que terminar. Deixar para o fim do turno é o que mais faz esquecer.",
  resumo: "Checklists, diário e anomalias",
  icone: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  titulo: "O dia a dia",
  topicos: [
    {
      titulo: "Hoje",
      sobre: "A primeira tela do dia. Ela monta uma fila com tudo o que você precisa fazer, do mais urgente para o menos.",
      onde: { href: "/hoje", label: "Abrir Hoje" },
      passos: [
        "No quadro Agenda estão os compromissos de hoje e dos próximos 7 dias. Toque em um para ver os detalhes.",
        "No quadro colorido, \"Próximo da fila\" é o que fazer agora. Toque no botão para ir direto ao assunto.",
        "Em \"Em seguida\" estão os próximos da fila. O que já venceu aparece primeiro e com a marca Urgente; depois vêm os que têm horário-limite, do mais cedo ao mais tarde, e por fim os sem prazo.",
        "A fila reúne os checklists, as rotinas, as pendências da loja (caixa de ontem, requisições para conferir, ocorrências paradas), as pendências do diário de bordo e as auditorias em conjunto.",
        "Um checklist que depende de outro aparece na fila só depois que o outro for concluído.",
        "Volte aqui antes de ir embora para ver se não ficou nada para trás.",
      ],
    },
    {
      titulo: "Agenda",
      sobre: "Reuniões, visitas e datas como a dedetização, num calendário só.",
      onde: { href: "/agenda", label: "Abrir a Agenda" },
      passos: [
        "Toque em um dia para ver o que está marcado nele. A tela Hoje já mostra os compromissos dos próximos dias.",
        "Para marcar, toque em + Novo compromisso e preencha o que é, a data e o horário.",
        "Líderes marcam para si. Gerentes marcam também para a equipe e a unidade.",
        "Se for algo fixo, escolha repetir toda semana ou todo mês.",
        "Com as notificações ativas, você é avisado quando é incluído, na véspera e antes do horário.",
      ],
    },
    {
      titulo: "Fazer um checklist",
      sobre: "É a lista de tarefas da sua função. Cada marcação fica registrada com seu nome e horário.",
      onde: { href: "/checklist", label: "Abrir Checklists" },
      passos: [
        "Abra Checklists, escolha Diário ou Semanal e toque na lista.",
        "Em cada tarefa, toque em Conforme quando ela estiver feita e certa. Marcou errado? Toque de novo no mesmo botão para desmarcar.",
        "Não conforme: use quando a tarefa não está como deveria. Escreva o motivo e toque em Salvar. O app abre uma anomalia sozinho, com o seu texto, e o gestor vê em Anomalias. Para corrigir o motivo, toque de novo em Não conforme.",
        "Foto obrigatória: toque em Conforme (ou Não conforme), tire a foto na hora e toque em Salvar.",
        "As fotos ficam protegidas: só abrem para quem está logado na sua empresa. Se uma foto não abrir, entre de novo no sistema.",
        "N/A: use quando a tarefa não é sua responsabilidade naquele dia. Ela sai da conta: não soma nem desconta, e um checklist inteiro em N/A não entra na conta do dia. Não use para tarefa que você só não conseguiu fazer.",
        "Tarefa conferida pelo app: antes de marcar, envie o diário de bordo, a requisição de insumos ou faça a contagem do estoque, conforme o aviso na tarefa.",
        "Lista bloqueada: termine primeiro a que o app indicar, como a abertura antes do fechamento. Cobrindo outra unidade, a abertura precisa ser feita naquela unidade.",
        "Prazo: concluir depois do horário-limite reduz a nota de pontualidade. O dia só vira às 2h da manhã.",
      ],
    },
    {
      titulo: "Diário de bordo",
      sobre: "O resumo do turno para a próxima liderança saber o que aconteceu sem precisar perguntar.",
      onde: { href: "/diario-de-bordo", label: "Abrir o diário" },
      quem: "Líderes e gerentes registram.",
      passos: [
        "Informe a data, o setor e a situação da operação: Estável, Sob pressão ou Instável, com a justificativa.",
        "Descreva o principal desvio. Se o turno correu bem, escreva Nenhum desvio.",
        "Explique o impacto, a causa raiz e o que você fez: corrigiu na hora, reorganizou a equipe, ajustou o processo ou escalou.",
        "Registre o que fez com a equipe, como feedback ou treinamento.",
        "Anote as pendências com o responsável por cada uma.",
        "Termine com sua autoavaliação e o que poderia ter feito melhor.",
      ],
    },
    {
      titulo: "Anomalias",
      sobre: "Qualquer coisa que saiu do normal: produto, atendimento, equipamento, comportamento ou segurança alimentar. Registrar é o que permite corrigir para não repetir.",
      onde: { href: "/anomalias", label: "Abrir Anomalias" },
      passos: [
        "Toque em + ou abra Anomalias e escolha Nova anomalia.",
        "Preencha a data, quem relata, o tipo e os setores envolvidos.",
        "Conte o que aconteceu com detalhes: o quê, com quem e em que momento.",
        "Diga a causa que você percebeu e se houve consequência imediata.",
        "Informe o que foi feito na hora e, se quiser, deixe uma sugestão para a próxima vez.",
        "Marcar como tratada: quem registrou, o gerente da unidade, o RH e o gestor. Os outros colegas só acompanham.",
      ],
    },
    {
      titulo: "Planos de ação",
      sobre: "Quando um problema se repete, o plano organiza quem faz o quê e até quando.",
      onde: { href: "/planos-de-acao", label: "Abrir Planos de ação" },
      passos: [
        "Em Minhas ações está o que foi atribuído a você, com o prazo.",
        "Ao começar, mude a ação para Em andamento.",
        "Ao terminar, marque como Feita.",
        "Depois o plano é verificado: se o problema voltou, começa um novo ciclo.",
      ],
    },
    {
      titulo: "Minhas rotinas",
      sobre: "Listas pessoais para não esquecer coisas suas. Ninguém mais vê.",
      onde: { href: "/rotinas", label: "Abrir rotinas" },
      passos: [
        "Toque em Nova rotina e dê um nome, como Antes de sair.",
        "Escreva um item por linha.",
        "Escolha os dias da semana. Sem nenhum marcado, vale todos os dias.",
        "Se quiser, coloque o horário do lembrete.",
      ],
    },
    {
      titulo: "Resumo do dia e Minha evolução",
      sobre: "Para fechar o dia e acompanhar sua constância.",
      onde: { href: "/resumo-do-dia", label: "Abrir o resumo" },
      passos: [
        "No Resumo do dia veja o que foi feito, as anomalias que você registrou e o que segue para amanhã.",
        "Em Minha evolução, um dia conta quando você faz tudo o que era esperado: checklists e rotinas.",
        "Acompanhe sua melhor sequência e os últimos 30 dias. Folga não entra como dia perdido.",
      ],
    },
    {
      titulo: "Cobrindo outra unidade",
      sobre: "Para o que você marcar contar na loja onde você está trabalhando naquele dia.",
      quem: "Aparece para quem pode cobrir.",
      passos: [
        "Antes de começar, abra o menu e escolha a unidade de hoje.",
        "Faça os checklists e registros normalmente: eles contam na unidade escolhida, e desmarcar ali não mexe no que você fez na sua unidade.",
        "Confira a unidade escolhida antes de enviar um pedido. Unidades que fecharam não aparecem na lista.",
      ],
    },
  ],
};

const PEDIDOS: Secao = {
  id: "pedidos",
  dica: "Confira o que chegou e confirme o recebimento. Sem isso o pedido continua em aberto.",
  resumo: "Requisições, contagem e perdas",
  icone: "M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
  titulo: "Pedidos, estoque e caixa",
  intro: "Estoque, contagem e caixa só aparecem quando a unidade está ligada ao ERP.",
  topicos: [
    {
      titulo: "Requisições",
      sobre: "O pedido de itens para a unidade. Interna é o que vem do estoque. Externa é compra, feita pelo gerente.",
      onde: { href: "/requisicoes", label: "Abrir Requisições" },
      passos: [
        "Toque em + e escolha Requisição, ou abra Requisições e Nova requisição.",
        "Escolha interna ou externa e busque os itens pelo nome.",
        "Informe a quantidade na medida do item: kg, L, un, caixa ou pacote. Peso é sempre em kg e líquido em litro: 500 g = 0,5 kg; 250 ml = 0,25 L. Se o item não existir, use Item personalizado.",
        "Se for um complemento de um pedido já enviado, indique que é excedente.",
        "Envie e acompanhe o status na lista.",
        "Quem confere digita o que saiu também em kg ou L. A balança mostra gramas: 9500 g são 9,5 kg. Se o número parecer em gramas, o app avisa e oferece a conta feita.",
        "Quando chegar, toque em Confirmar o que chegou e anote faltas ou itens danificados.",
      ],
    },
    {
      titulo: "Solicitações",
      sobre: "Para o que não está no catálogo de pedidos, como um rádio comunicador ou uma lâmpada.",
      onde: { href: "/solicitacoes", label: "Abrir Solicitações" },
      passos: [
        "Abra Solicitações e toque em Nova solicitação.",
        "Escreva o item, a quantidade e uma observação explicando o motivo.",
        "Espere a aprovação. Depois o status mostra que está aguardando a compra.",
        "Quando o item chega, o pedido é marcado como Chegou.",
      ],
    },
    {
      titulo: "Estoque e Contagem",
      sobre: "Estoque é consulta. Contagem é você conferindo o que existe de verdade no local.",
      passos: [
        "Estoque: veja o saldo e os alertas de sem estoque, abaixo do mínimo e perto de vencer.",
        "Contagem: abra a que está em Para fazer, ou toque em Contar todos os itens.",
        "Conte item por item e digite a quantidade. Item que não tem, conte 0.",
        "O saldo esperado não aparece de propósito: conte o que você vê.",
        "Ao terminar, toque em Entregar para conferência.",
      ],
    },
    {
      titulo: "Fechamento de caixa",
      sobre: "O caixa do dia informado direto no app, sem planilha.",
      quem: "Líderes e gerentes.",
      passos: [
        "Escolha o dia e o caixa.",
        "Informe os recebimentos de cada maquininha e o dinheiro.",
        "Lance vouchers usados e vendidos, com o código de cada um.",
        "Registre as saídas com a finalidade, como gelo ou motoboy.",
        "Revise, escreva observações se precisar e envie.",
        "Depois de conferido pelo financeiro, a correção é pedida a ele.",
      ],
    },
    {
      titulo: "Perdas",
      sobre: "Os lançamentos que mostram onde a unidade está perdendo produto e dinheiro.",
      onde: { href: "/perdas", label: "Abrir Perdas" },
      passos: [
        "Filetagem: pescado, peso recebido, filé, pontas, peles e aparas.",
        "Resto ingesta: experiências vendidas e o desperdício em quilos.",
        "Quebra de utensílios: item, quantidade e motivo.",
        "Pedidos com erro: total de pedidos, quantos tiveram erro e o motivo.",
        "Cada função vê só os lançamentos que são dela.",
      ],
    },
    {
      titulo: "Formulários",
      sobre: "Registros próprios da empresa, criados conforme a necessidade.",
      passos: [
        "Abra Formulários e escolha qual preencher.",
        "Preencha os campos e envie.",
        "O menu só aparece quando existe algum formulário ativo.",
      ],
    },
    {
      titulo: "Chave do ERP de cada loja",
      sobre: "Cada loja pode ter a sua chave do ERP. Com ela, o ERP só aceita os dados daquela loja.",
      quem: "Gestores.",
      onde: { href: "/gerenciar", label: "Abrir Gerenciar" },
      passos: [
        "No ERP, abra Configurações › Empresa › Integrações e, em App de requisição, toque em Gerar chave na loja.",
        "Copie a chave na hora: ela aparece uma vez só.",
        "No DiaCheck, abra Gerenciar › ERP › Chave de cada loja, cole a chave na loja certa e toque em Salvar chaves.",
        "O DiaCheck confere com o ERP antes de gravar. Chave errada ou de outra loja é recusada.",
        "Loja sem chave própria usa a chave geral enquanto ela estiver ligada no ERP.",
        "Para trocar a chave, gere outra no ERP e cole aqui. A antiga para de valer na hora.",
      ],
    },
  ],
};

const ACOMPANHAR: Secao = {
  id: "acompanhar",
  dica: "Quer saber como você está indo? Minha evolução mostra sua sequência de dias completos.",
  resumo: "Histórico, escala e fichas",
  icone: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  titulo: "Acompanhamento e consulta",
  topicos: [
    {
      titulo: "Relatórios e Histórico",
      sobre: "Para conferir o que já foi feito.",
      onde: { href: "/historico", label: "Abrir o histórico" },
      passos: [
        "Relatórios: escolha um dia ou um período e veja os checklists concluídos.",
        "Histórico: toque em Ver detalhes para ver cada resposta, com horário e fotos.",
        "Se precisar enviar para alguém, use Exportar PDF.",
      ],
    },
    {
      titulo: "Escala",
      sobre: "As folgas do mês de cada pessoa.",
      passos: [
        "Escolha o mês e procure o seu nome. F é folga.",
        "No seu dia de folga o app não cobra checklist.",
        "Troca de folga não é combinada entre colegas: fale com a gestão, que ajusta a escala.",
      ],
    },
    {
      titulo: "Fichas e POPs",
      sobre: "Como preparar e como fazer, no padrão da casa.",
      onde: { href: "/documentos", label: "Abrir Fichas e POPs" },
      passos: [
        "Abra Fichas e POPs e procure pelo nome.",
        "Consulte antes de produzir ou quando tiver dúvida sobre um procedimento.",
        "Se algo na ficha não bate com o que é feito, avise a liderança.",
      ],
    },
  ],
};

const AJUDA: Secao = {
  id: "suporte",
  dica: "Respondeu e o problema continua? Escreva no mesmo chamado, que ele reabre.",
  resumo: "Abrir um chamado",
  icone: "M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  titulo: "Precisa de ajuda?",
  topicos: [
    {
      titulo: "Abrir um chamado",
      sobre: "Para erro no app, dúvida, problema de acesso ou sugestão.",
      onde: { href: "/suporte", label: "Abrir Suporte" },
      passos: [
        "Abra Mais, depois Suporte, e toque em Pedir ajuda.",
        "Escolha o assunto.",
        "Conte em qual tela você estava, o que tentou fazer e o que apareceu.",
        "Anexe um print da tela, se puder.",
        "Acompanhe a resposta em Suporte. Você recebe aviso se as notificações estiverem ativas.",
      ],
    },
  ],
};

export default async function AjudaPage() {
  const user = await getCurrentUser();
  const secoes =
    user.profile === "rh"
      ? [COMECO, AJUDA]
      : [COMECO, DIA, PEDIDOS, ACOMPANHAR, AJUDA];

  return (
    <div className="ajuda">
      <header className="ajuda-capa">
        {/* eslint-disable-next-line @next/next/no-img-element -- logo do próprio app */}
        <img src="/diacheck-logo-dark.png" alt="DiaCheck" width={190} height={43} />
        <h1>Tudo em ordem, do começo ao <span>fim do dia.</span></h1>
        <p>O guia do app para a sua rotina. Escolha um assunto.</p>
      </header>

      <nav className="ajuda-indice" aria-label="Seções">
        {secoes.map((s) => (
          <a key={s.id} href={`#${s.id}`}>
            <Icone d={s.icone} />
            <span>
              <strong>{s.titulo}</strong>
              <small>{s.resumo}</small>
            </span>
          </a>
        ))}
      </nav>

      {secoes.map((s) => (
        <section key={s.id} id={s.id}>
          <div className="ajuda-titulo">
            <Icone d={s.icone} />
            <div>
              <span className="ajuda-olho">Guia · {s.resumo}</span>
              <h2>{s.titulo}</h2>
            </div>
          </div>
          {s.intro && <p className="ajuda-intro">{s.intro}</p>}
          <div className="ajuda-lista">
            {s.topicos.map((t) => {
              return (
                <details key={t.titulo} className="ajuda-topico">
                  <summary>
                    <span>{t.titulo}</span>
                  </summary>
                  <div className="ajuda-corpo">
                    <p className="ajuda-sobre">{t.sobre}</p>
                    {t.quem && <span className="ajuda-quem">{t.quem}</span>}
                    <ol>
                      {t.passos.map((p) => {
                        // O começo antes dos dois-pontos ("No iPhone:", "N/A:") é o rótulo do passo.
                        const corte = p.indexOf(": ");
                        return (
                          <li key={p}>
                            {corte > 0 && corte <= 32 ? <><strong>{p.slice(0, corte)}</strong>{p.slice(corte)}</> : p}
                          </li>
                        );
                      })}
                    </ol>
                    {/* Telas de operação nem sempre valem para o RH */}
                    {t.onde && user.profile !== "rh" && <Link href={t.onde.href} className="ajuda-ir">{t.onde.label} →</Link>}
                  </div>
                </details>
              );
            })}
          </div>
          <p className="ajuda-dica">{s.dica}</p>
        </section>
      ))}

      <footer className="ajuda-rodape">
        {/* eslint-disable-next-line @next/next/no-img-element -- logo do próprio app */}
        <img className="claro" src="/diacheck-logo.png" alt="DiaCheck" width={130} height={30} />
        {/* eslint-disable-next-line @next/next/no-img-element -- logo do próprio app */}
        <img className="escuro" src="/diacheck-logo-dark.png" alt="DiaCheck" width={130} height={30} />
        <span>diacheck.app.br</span>
      </footer>
    </div>
  );
}

function Icone({ d }: { d: string }) {
  return (
    <span className="ajuda-icone" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} />
      </svg>
    </span>
  );
}
