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

## Achados Prioritários

### 1. Adequação por papel

- `VIEWER` não deve enxergar painéis de cadastro e edição como elemento central
  da tela.
- fluxos de consulta devem priorizar filtros, tabelas, exportação e navegação
  para detalhe.
- `ADMIN` e `EDITOR` podem operar formulários, mas não precisam vê-los sempre
  abertos por padrão em todas as telas.

### 2. Dashboard acionável

- o dashboard precisa oferecer saídas claras para ação:
  - abrir listas filtradas
  - exportar CSV
  - navegar para auditoria
  - preparar material para reports e apresentações
- o painel deve servir como cockpit operacional, não apenas como sumário visual.

### 3. Feedbacks e estados

- carregamentos devem ser mais localizados por card, aba ou bloco
- feedbacks devem permanecer próximos da ação que os gerou
- confirmações críticas devem migrar de `prompt/confirm` do navegador para
  modais próprios

### 4. Hierarquia visual

- telas com layout `lista + formulário` precisam reduzir competição visual
- formulários devem ser recolhidos, contextuais ou claramente subordinados à
  consulta
- abas densas como `Aditivos` e `Documentos` precisam separar melhor inventário
  existente de novas ações

### 5. Clareza textual

- toda a UI deve passar por saneamento de encoding e revisão de microcopy
- textos devem refletir o contexto institucional da AMN e evitar termos técnicos
  desnecessários

## Plano de Intervenção

### Prioridade 1

- corrigir encoding e textos principais
- separar navegação em `Operação` e `Administração`
- ocultar painéis de cadastro para `VIEWER`
- manter ações visíveis apenas quando fizerem sentido por papel

### Prioridade 2

- introduzir modais próprios para confirmações e transições críticas
- remover dependência de `window.prompt` e `window.confirm`

### Prioridade 3

- revisar o padrão `lista + formulário sempre aberto`
- recolher formulários por padrão em `Contratos` e `Certames`
- aplicar colapso completo do card lateral nos módulos operacionais em que a
  consulta deve prevalecer sobre o cadastro contínuo
- reorganizar `Detalhe do contrato` para distinguir consulta e ação

### Prioridade 4

- tornar o dashboard mais acionável
- adicionar links para listas, relatórios e exportações
- criar caminhos úteis para preparação de apresentações e reports externos

### Prioridade 5

- refinar estados vazios, loaders e feedbacks por bloco
- consolidar uma linguagem de produto mais madura e natural

## Situação da execução

Já avançado nesta frente:

- separação entre `Operação` e `Administração` no shell
- adequação da experiência de `VIEWER`
- modais próprios para confirmações críticas
- cards de cadastro colapsados por padrão em usuários, parceiros, serviços,
  contratos e certames
- dashboard e detalhe do contrato com estados de carregamento e vazio mais
  localizados
