# Frontend UX Review

## Referencial

Esta revisão usa como base as heurísticas de Nielsen, com foco em:

- visibilidade do status do sistema
- correspondência com o mundo real
- controle e liberdade do usuário
- consistência e padrões
- prevenção de erro
- reconhecimento em vez de memorização
- flexibilidade e eficiência de uso
- design estético e minimalista
- ajuda ao reconhecimento e recuperação de erros

## Achados prioritários originais

### 1. Adequação por papel

- `VIEWER` não deve enxergar painéis de cadastro e edição como elemento central da tela
- fluxos de consulta devem priorizar filtros, tabelas, exportação e navegação para detalhe
- `ADMIN` e `EDITOR` podem operar formulários, mas não precisam vê-los sempre abertos por padrão

### 2. Dashboard acionável

- o dashboard deve oferecer saídas claras para ação
- o painel precisa apoiar leitura operacional real, não apenas resumo visual

### 3. Feedbacks e estados

- carregamentos devem ser localizados por card, aba ou bloco
- feedbacks devem permanecer próximos da ação que os gerou
- confirmações críticas devem migrar de `prompt/confirm` para modais próprios

### 4. Hierarquia visual

- telas com layout `lista + formulário` precisam reduzir competição visual
- formulários devem ser recolhidos, contextuais ou subordinados à consulta
- abas densas como `Aditivos` e `Documentos` precisam separar melhor inventário e novas ações

### 5. Clareza textual

- toda a UI deve passar por saneamento de encoding e revisão de microcopy
- textos devem refletir o contexto institucional do produto e evitar termos técnicos desnecessários

## Situação atual da execução

Já concluído nesta frente:

- separação entre `Operação` e `Administração` no shell
- adequação da experiência de `VIEWER` e `ADMIN` nas telas de domínio
- matriz de visibilidade por role no frontend
- modais próprios para confirmações críticas
- cards de cadastro colapsados por padrão em usuários, parceiros, serviços, contratos e certames
- dashboard operacional redesenhado com foco em vigências, base ativa e apoio a reports
- detalhe do contrato com estados de carregamento e vazio mais claros
- limpeza rápida de filtros nas listagens principais
- paginação local inicial na auditoria
- lapidação da tela de login
- padronização mais consistente de ações principais e botões operacionais

## Pendências ainda válidas

### Prioridade 1

- aprofundar drill-down do dashboard
- ampliar relatórios e navegações orientadas a reunião e acompanhamento

### Prioridade 2

- revisar responsividade fina do dashboard e de telas densas em larguras menores
- consolidar mais estados vazios e textos de apoio em módulos menos usados

### Prioridade 3

- revisar o detalhe do contrato com foco em evolução de UX para aditivos e documentos
- avaliar melhorias adicionais na experiência de auditoria quando o volume crescer

## Leitura atual

A maior parte da revisão heurística inicial já foi absorvida no produto.

O frontend deixou a fase de protótipo e hoje já opera como sistema interno utilizável. O foco de UX agora deixa de ser correção estrutural ampla e passa a ser refinamento incremental, principalmente em:

- drill-down e reporting no dashboard
- ergonomia de módulos densos
- clareza em cenários de uso prolongado
