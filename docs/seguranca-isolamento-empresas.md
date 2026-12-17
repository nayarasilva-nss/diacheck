# Isolamento de empresas e integração ERP

## Regra do produto

O ERP é exclusivo da Kenkyo. Outras empresas não veem a aba de ERP nem os módulos dependentes da integração, e o servidor não permite configurar ou usar a conexão ERP por meio de ações diretas. Isso não impede o uso das funcionalidades independentes do ERP, como checklists e requisições locais.

## Antes de publicar esta alteração

Configure `ERP_ORGANIZATION_ID` no ambiente de deploy com o ID numérico da organização Kenkyo. Confirme esse ID no banco por consulta de leitura ou no painel de administração antes de configurar. **Não use nome, slug nem ID presumido.** Sem o ID correto, o ERP fica desabilitado para todas as empresas, inclusive a Kenkyo.

Para a Kenkyo autorizada, a ligação cadastrada na própria empresa prevalece; caso não exista, as variáveis legadas `ERP_API_URL` e `ERP_API_TOKEN` continuam disponíveis somente para ela. Nenhuma credencial ou dado existente é removido por esta alteração.

## Validação em ambiente de homologação

1. Identificar a organização Kenkyo de teste e configurá-la em `ERP_ORGANIZATION_ID`.
2. Confirmar que outro cliente não vê a aba ERP e que suas tentativas diretas de configuração ou uso da integração são recusadas, inclusive caso possua credenciais previamente gravadas.
3. Confirmar que a Kenkyo consegue acessar catálogo, requisições, solicitações, anomalias, contagens e demais fluxos dependentes do ERP; testar conexão própria e legada, conforme usadas.
4. Testar uma conta ativa, uma pendente e uma suspensa, incluindo acesso direto a rotas de exportação, ações e upload. Pendentes e suspensas não devem acessar dados protegidos.
5. Validar aprovação e suspensão durante uma sessão existente; após reaprovação, o usuário deve voltar a acessar sem alterar seus dados.
6. Testar a fila de requisições antes da publicação.

Execute `npm test`, `npm run lint` e `npm run build` usando variáveis e banco de homologação adequados. Esses testes unitários não substituem os testes acima.

## Limitações ainda abertas

Arquivos de documentos e evidências existentes estão em armazenamento público por URL. Esta alteração **não** os torna privados nem os migra; a migração precisa preservar os arquivos e links existentes até a troca validada. Também são necessárias revisão completa de permissões por perfil, testes de isolamento entre empresas, monitoramento e teste de recuperação de backup antes da expansão comercial.
