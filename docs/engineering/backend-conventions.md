# Backend Conventions

> Documento vivo de convencoes gerais do backend. Para detalhes por camada, complemente a leitura com `repository-design-guidelines.md` e `service-design-guidelines.md`.

## Objetivo

Este documento define as convencoes arquiteturais e de implementacao adotadas no backend do `AMContracts`.

Ele existe para garantir:

- consistencia entre modulos
- previsibilidade de comportamento
- separacao clara de responsabilidades
- facilidade de manutencao
- onboarding mais rapido

## Stack

Backend construido com:

- Node.js
- Express
- TypeScript
- Prisma ORM
- PostgreSQL

Bibliotecas auxiliares relevantes:

- Zod para validacao
- JWT para autenticacao

## Arquitetura

O backend segue uma arquitetura monolitica modular por dominio.

Estrutura base:

- `src/modules`
- `src/middlewares`
- `src/utils`
- `src/config`
- `src/routes`

Cada modulo deve manter, quando fizer sentido:

- `controller`
- `service`
- `repository`
- `schemas`
- `routes`

Fluxo padrao:

`Routes -> Controllers -> Services -> Repositories -> Prisma -> PostgreSQL`

## Separacao de responsabilidades

### Controller

Responsavel por:

- receber requisicao HTTP
- validar `params`, `query` e `body` com Zod
- chamar services
- converter erro em resposta HTTP

Controllers nao implementam regra de negocio.

### Service

Responsavel por:

- implementar regras de dominio
- validar invariantes
- orquestrar repositories e integracoes

Services nao conhecem HTTP.

### Repository

Responsavel por:

- acesso ao banco
- queries Prisma

Repository e a unica camada que conhece Prisma diretamente.

## Validacao de entrada

Validacao HTTP deve ser feita com Zod, no modulo correspondente.

Padrao:

- schemas em arquivo proprio, por exemplo `userSchemas.ts`
- parse no controller

Exemplo:

```ts
const data = createUserSchema.parse(req.body);
```

Nao mover validacao HTTP para repository.

## Tratamento de erros HTTP

O backend usa `handleServiceError` para mapear erros conhecidos em respostas HTTP.

Padrao do controller:

1. tratar `ZodError` localmente com `400`
2. chamar `handleServiceError(error, errorMap, 500)`
3. usar fallback `500` para erro inesperado

Cada controller deve manter um unico `errorMap`.

## Mensagens de erro

Mensagens lancadas por services devem ser:

- estaveis
- curtas
- previsiveis

Evitar mensagens dinamicas quando elas forem usadas como chave de mapeamento.

## AuditLog vs SystemErrorLog

O backend agora possui dois mecanismos diferentes de rastreabilidade:

### `AuditLog`

Uso:

- trilha funcional e negocial
- create/update/delete/status change/login/upload
- resposta a perguntas sobre quem fez determinada acao no produto

### `SystemErrorLog`

Uso:

- falhas tecnicas
- erros inesperados
- problemas de integracao
- investigacao operacional e administrativa

`SystemErrorLog` nao deve ser acoplado a `AuditLog`.

## Convencao para log tecnico

O ponto central de captura e:

- `api/src/utils/captureSystemError.ts`

Regras:

- receber `error: unknown`
- normalizar mensagem, nome, codigo e stack
- sanitizar detalhes antes da persistencia
- nunca relancar erro se o proprio logger falhar
- fazer fallback discreto em `console.error`

Integracoes prioritarias:

- middleware global de erro
- integracoes externas
- e-mail
- storage/documentos
- autenticacao
- bootstrap critico

Nao espalhar `try/catch` so para logar erro em todo lugar. O logger tecnico deve entrar em pontos de fronteira e em fluxos realmente criticos.

## Sanitizacao

Nunca persistir no logger tecnico:

- senhas
- tokens
- cookies
- headers completos de autorizacao
- segredos
- payload bruto desnecessario

Campos sensiveis devem ser mascarados.

## Convencao de resposta

Controllers devem expor apenas mensagens adequadas ao cliente.

Detalhes tecnicos profundos como `stackTrace` e `detailsJson` devem ficar no `SystemErrorLog`, nao na resposta HTTP publica.

## Password policy e autenticacao

Regras atuais do backend:

- novos usuarios nascem com senha temporaria
- primeiro acesso exige troca de senha
- senha expira periodicamente
- nova senha nao pode repetir a atual
- nova senha nao pode repetir a imediatamente anterior
- `ADMIN` pode redefinir senha de qualquer usuario

Quando a troca de senha for obrigatoria ou a senha estiver expirada, rotas de negocio devem responder:

```json
{
  "message": "Password change required"
}
```

Rotas essenciais:

- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `POST /auth/change-password`

## Hardening

O backend deve manter protecao basica para rotas publicas de autenticacao:

- rate limit em login
- rate limit em refresh
- rate limit em logout
- rate limit em troca de senha

Eventos sensiveis continuam gerando `AuditLog` quando aplicavel.

## Evolucoes futuras naturais

- middleware global de erro mais rico
- catalogo tipado de erros
- dashboard administrativa para `SystemErrorLog`
- deduplicacao por fingerprint
- exportacoes backend-driven para consultas institucionais
