# Docs Index

Esta pasta foi reorganizada para separar documentacao viva, revisoes e material historico.

## Comece por aqui

- `getting-started/configuration-guide.md`
  Guia principal de configuracao, relacao entre arquivos `.env`, primeira carga e operacao local
- `../README.md`
  Visao geral do projeto e fluxo rapido de subida com Docker
- `../SETUP-NOVA-MAQUINA.md`
  Checklist direto para instalar e subir em uma maquina nova

## Estrutura atual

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
2. `getting-started/configuration-guide.md`
3. `architecture/system-architecture.md`
4. `architecture/document-storage-architecture.md`
5. `domain/contract-domain-model.md`

## Observacoes

- `archive/current-sprint.md` foi mantido apenas como historico; o backlog vivo esta no Notion.
- `archive/frontend-brand-guidelines.md` foi preservado como referencia historica, mas pode divergir do direcionamento atual de branding para `AMContracts`.
