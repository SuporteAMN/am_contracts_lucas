# Docs Index

Esta pasta foi reorganizada para separar documentacao viva, revisoes e material historico.

## Comece por aqui

- `../memory.md`
  Memoria operacional viva para continuidade entre maquinas, sessoes e instancias do Codex
- `decisions.md`
  Registro curto de decisoes tecnicas e processuais que nao devem ficar apenas em conversa
- `handoff-template.md`
  Modelo de repasse rapido para trocar de maquina ou retomar uma sessao
- `getting-started/configuration-guide.md`
  Guia principal de configuracao, relacao entre arquivos `.env`, primeira carga e operacao local
- `getting-started/configuration-consistency-matrix.md`
  Matriz rapida para validar quais valores precisam bater entre arquivos e servicos
- `getting-started/mail-server-config.md`
  Guia especifico para configurar SMTP, recuperacao de senha e envio de credenciais iniciais
- `getting-started/containerized-installation-step-by-step.md`
  Guia detalhado, a prova de erros, para subir a versao containerizada
- `architecture/technical-observability.md`
  Arquitetura e regras do subsistema transversal de log de falhas tecnicas
- `../README.md`
  Visao geral do projeto e fluxo rapido de subida com Docker
- `../SETUP-NOVA-MAQUINA.md`
  Checklist direto para instalar e subir em uma maquina nova

## Estrutura atual

- `memory.md` na raiz:
  contexto operacional vivo do projeto

### `getting-started/`

- configuracao operacional e bootstrap do ambiente

### `architecture/`

- arquitetura atual do sistema
- diagrama arquitetural
- arquitetura de armazenamento de documentos

### `domain/`

- modelo de dominio contratual
- regras de negocio vigentes para contratos e aditivos

### `engineering/`

- convencoes de backend
- diretrizes de repositories
- diretrizes de services

### `reviews/`

- revisoes de UX
- relatorios de seguranca e pentest

### `archive/`

- material historico, exploratorio, provisorio ou superado por documentos mais recentes
- use esses arquivos como contexto de decisao, nao como fonte principal de operacao

## Documentos vivos recomendados

Se voce quer entender o estado atual do projeto sem ler tudo, use esta ordem:

1. `../README.md`
2. `../memory.md`
3. `decisions.md`
4. `getting-started/configuration-guide.md`
5. `getting-started/configuration-consistency-matrix.md`
6. `getting-started/mail-server-config.md`
7. `getting-started/containerized-installation-step-by-step.md`
8. `architecture/system-architecture.md`
9. `architecture/document-storage-architecture.md`
10. `domain/contract-domain-model.md`

## Fonte principal por tema

- arquitetura do sistema: `architecture/system-architecture.md`
- observabilidade tecnica e log de falhas: `architecture/technical-observability.md`
- memoria operacional viva: `../memory.md`
- registro de decisoes: `decisions.md`
- template de handoff: `handoff-template.md`
- configuracao e arquivos `.env`: `getting-started/configuration-guide.md`
- matriz de consistencia de configuracao: `getting-started/configuration-consistency-matrix.md`
- configuracao do servidor de e-mail: `getting-started/mail-server-config.md`
- instalacao containerizada passo a passo: `getting-started/containerized-installation-step-by-step.md`
- setup rapido de maquina nova: `../SETUP-NOVA-MAQUINA.md`
- dominio contratual: `domain/contract-domain-model.md`
- armazenamento de documentos: `architecture/document-storage-architecture.md`
- convencoes gerais de backend: `engineering/backend-conventions.md`
- detalhes de repositories: `engineering/repository-design-guidelines.md`
- detalhes de services: `engineering/service-design-guidelines.md`
- backlog e planejamento corrente: Notion

## Politica editorial

- documentos em `architecture`, `domain`, `engineering`, `getting-started` e `reviews` devem refletir o estado atual do projeto
- documentos em `archive` existem como historico de decisao, proposta ou plano antigo
- quando houver divergencia entre um documento vivo e um arquivo em `archive`, prevalece o documento vivo

## Observacoes

- `archive/current-sprint.md` foi mantido apenas como historico; o backlog vivo esta no Notion.
- `archive/frontend-brand-guidelines.md` foi preservado como referencia historica, mas pode divergir do direcionamento atual de branding para `AMContracts`.
