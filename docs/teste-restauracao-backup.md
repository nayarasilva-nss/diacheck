# Teste de restauração do backup (Neon)

Objetivo: provar que, se algo der errado, dá para recuperar o banco do DiaCheck.
Quem faz: a proprietária, no painel do Neon (a cópia de teste contém dados reais).
Frequência sugerida: uma vez agora e depois a cada 3 meses.

## Como era o banco em 17/12/2026 (só leitura)
- PostgreSQL 17 no Neon, 19 MB, 50 tabelas.
- 28.247 marcações de checklist (a última em 17/12/2026, 20h51 de Brasília), 23 usuários.
- Maiores tabelas: checklist_completions (28.247), requisicao_itens (9.385), history (3.914).

## Passo a passo (não mexe no banco de produção)
1. Entre em https://console.neon.tech e abra o projeto do DiaCheck.
2. Veja até quando o Neon guarda histórico: página do projeto, **Settings**, janela de restauração
   (o prazo depende do plano). Anote: ______ horas/dias.
3. Em **Branches**, escolha **Create branch** a partir do branch principal, marcando um momento
   do passado dentro da janela (ex.: ontem à tarde). Dê o nome `teste-restauracao`.
   Nunca use "Restore" no branch principal: isso volta o banco de verdade.
4. Abra o branch novo e copie a string de conexão dele. Não cole em chat nem em arquivo do projeto.
5. No editor SQL do próprio Neon (selecionando o branch `teste-restauracao`), rode:

   ```sql
   select (select count(*) from checklist_completions) marcacoes,
          (select count(*) from users) usuarios,
          (select count(*) from requisicoes) requisicoes,
          (select max(completed_at) from checklist_completions) ultima_marcacao;
   ```
6. Confira: os números devem ser iguais ou ligeiramente menores que os atuais (só falta o que
   aconteceu depois do momento escolhido) e a última marcação deve ser do momento escolhido.
7. Cronometre quanto tempo levou do passo 3 ao 6: é o tempo real de recuperação.
8. Apague o branch `teste-restauracao` (Branches, menu do branch, Delete).

## Anote o resultado
- Data do teste: ______  Janela de histórico: ______  Tempo para recuperar: ______
- Números batem? sim / não. Observações: ______

## Se um dia precisar restaurar de verdade
Avise antes de agir: restaurar o branch principal volta o banco para o passado e perde o que foi
gravado depois. Prefira criar o branch do passado, comparar, e copiar só o que faltou.
