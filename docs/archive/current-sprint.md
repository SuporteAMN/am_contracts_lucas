# Sprint Corrente

> Arquivo mantido apenas como historico. A priorizacao e o backlog vivos estao no Notion.

## Momento do produto

O projeto está na fase pós-`v0.4.0`, com homologação funcional inicial concluída e foco atual em:

- implantação local dirigida
- estabilização operacional
- coleta estruturada de feedback
- refinamentos de UX e reporting nos módulos centrais

Referências-base:

- `README.md`
- `CHANGELOG.md`
- `docs/frontend-ux-review.md`
- `docs/business-rules-contracts-and-amendments.md`

## Objetivo da sprint corrente

Preparar a versão AMN para uma rodada controlada de uso local com segurança, previsibilidade de ambiente e backlog curto de refinamentos operacionais.

## Itens em andamento

- consolidar o checklist final de implantação local dirigida
- validar o ambiente de operação local com banco, MinIO, API e frontend
- estruturar a coleta de bugs, sugestões e feedback de usuários
- aprofundar drill-down do dashboard
- ampliar relatórios e navegações orientadas a reunião e acompanhamento
- revisar o detalhe do contrato com foco em aditivos e documentos
- eliminar warnings de depreciação ainda visíveis na suíte automatizada da API

## Entregas recentes já consolidadas

- isolamento do ambiente de testes da API com proteção contra reset acidental da base local
- endurecimento da sessão com refresh token em cookie `HttpOnly`
- access token mantido apenas em memória no frontend
- logout automático por inatividade após 30 minutos
- checklist operacional de subida local no `README.md`
- botão de cópia controlada da senha temporária na gestão de usuários

## Estado validado em 2026-03-30

- branch `main` sincronizada com `origin/main`
- `npm run build` da API concluído com sucesso
- `npm test` da API concluído com `5/5` testes passando em `am_contracts_test`
- `npm run build` do frontend concluído com sucesso
- suíte ainda emite warnings de depreciação ligados a `pg` e execução de child process
- `npm install` da API também expõe dependências transientes depreciadas como `inflight`, `rimraf@2`, `glob@7`, `lodash.isequal` e `fstream`

## Próximos itens de backlog

- revisar responsividade fina do dashboard e telas densas
- evoluir exportações institucionais com preferência por geração no backend
- avaliar melhorias adicionais na experiência de auditoria conforme aumento de volume
- revisar o runner e a suíte da API para remover warnings de depreciação antes da rodada ampliada de homologação
- revisar a árvore de dependências do backend e planejar atualização de pacotes depreciados em prioridade média, após a rodada de teste local
- retomar backlog estrutural por risco, esforço e dependências após a rodada de validação operacional

## Critérios de saída desta sprint

- ambiente local sobe de forma reproduzível
- testes usam base separada de homologação
- principais fluxos operacionais passam em validação manual
- backlog seguinte fica priorizado com base em risco operacional e feedback real
