# Technical Observability

Documento vivo de referencia para o subsistema de observabilidade tecnica do backend.

## Objetivo

`SystemErrorLog` existe para registrar falhas tecnicas e operacionais do sistema,
sem misturar esse uso com a auditoria funcional do produto.

Ele foi criado para cobrir:

- rastreabilidade de falhas em ambiente real
- investigacao administrativa posterior
- classificacao por modulo, camada, severidade e status
- persistencia duravel em PostgreSQL
- integracao incremental com pontos criticos do backend

## Distincao entre `AuditLog` e `SystemErrorLog`

Os dois recursos coexistem, mas atendem problemas diferentes:

- `AuditLog`
  - registra eventos negociais e administrativos do produto
  - responde a perguntas como "quem alterou este contrato?" ou "quem desativou este usuario?"
- `SystemErrorLog`
  - registra falhas tecnicas, erros inesperados e problemas de integracao
  - responde a perguntas como "qual modulo falhou?", "em qual camada?", "com que severidade?" e "o incidente ja foi tratado?"

`SystemErrorLog` nao substitui `AuditLog` e nao deve ser acoplado a ele.

## Modelagem

O recurso usa um model Prisma proprio:

- `SystemErrorLog`

Campos principais:

- `module`
- `layer`
- `severity`
- `status`
- `message`
- `errorCode`
- `errorName`
- `stackTrace`
- `detailsJson`
- `environment`
- `route`
- `httpMethod`
- `requestId`
- `serviceName`
- `hostName`
- `userId`
- `referenceType`
- `referenceId`
- `fingerprint`
- `resolvedAt`
- `resolvedByUserId`
- `resolutionNotes`

Enums principais:

- `SystemModule`
- `SystemLayer`
- `ErrorSeverity`
- `ErrorStatus`

## Arquitetura do modulo

O recurso segue o mesmo padrao modular do backend:

- `api/src/modules/SystemErrorLog/systemErrorLogSchemas.ts`
- `api/src/modules/SystemErrorLog/systemErrorLogRepository.ts`
- `api/src/modules/SystemErrorLog/systemErrorLogService.ts`
- `api/src/modules/SystemErrorLog/systemErrorLogController.ts`
- `api/src/modules/SystemErrorLog/systemErrorLogRoutes.ts`

Responsabilidades:

- controller: validacao HTTP com Zod e respostas administrativas
- service: orquestracao, paginação, mudanca de status e normalizacao leve
- repository: unica camada que conhece Prisma diretamente

## Captura padronizada

O ponto central de integracao e:

- `api/src/utils/captureSystemError.ts`

Esse helper:

- recebe `error: unknown`
- normaliza nome, mensagem, codigo e stack
- sanitiza detalhes antes da persistencia
- mascara campos sensiveis
- gera `fingerprint`
- inclui contexto de request quando disponivel
- persiste via `systemErrorLogService`
- nunca relanca erro se o proprio logging falhar

Fallback em falha do logging:

- `console.error`

## Sanitizacao

O logger tecnico nao deve armazenar:

- senhas
- tokens
- cookies
- headers de autorizacao
- secrets
- access keys
- secret keys
- payloads brutos desnecessarios

Regras atuais:

- chaves sensiveis sao mascaradas como `[redacted]`
- strings longas sao truncadas
- profundidade de objetos e limitada
- o contexto persistido deve ser selecionado e sanitizado

## Integracoes iniciais

A primeira rodada de integracao cobre:

- middleware global de erro HTTP
- modulo de e-mail
- integracao de documentos/storage
- controlador de autenticacao
- bootstrap critico do servidor

Isso cria observabilidade transversal sem espalhar `try/catch` indiscriminado por
todo o backend.

## Consulta administrativa

O recurso foi exposto inicialmente como API administrativa:

- `GET /system-error-logs`
- `GET /system-error-logs/:id`
- `PATCH /system-error-logs/:id/status`

Regras atuais:

- acesso restrito a `ADMIN`
- listagem paginada
- filtros por modulo, camada, severidade, status, usuario, referencia, texto e periodo
- `stackTrace` e `detailsJson` ficam reservados ao endpoint de detalhe

## Status de tratamento

Fluxo atual de status:

- `OPEN`
- `ACKNOWLEDGED`
- `RESOLVED`
- `IGNORED`

Nesta etapa, o sistema guarda apenas o estado atual e os metadados de resolucao.
Nao existe ainda historico completo de transicoes.

## Trade-offs atuais

- ainda nao existe UI dedicada no frontend; a consulta administrativa e backend-first
- `referenceType` foi mantido como string normalizada para permitir integracao incremental
- `fingerprint` foi introduzido para preparar futuras estrategias de deduplicacao, mas ainda sem agregacao automatica
- o subsistema registra falhas tecnicas, mas nao substitui uma stack externa completa de observabilidade

## Evolucoes futuras naturais

- tela administrativa para consulta e triagem
- deduplicacao e agrupamento por `fingerprint`
- integracao com exportacao administrativa
- politicas de retencao e limpeza
- ampliacao de cobertura para outros pontos criticos do backend
