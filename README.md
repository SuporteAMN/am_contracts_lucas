# Contracts Manager

Evolucao do sistema de gestao contratual com foco em consistencia arquitetural, seguranca de autenticacao e expansao modular do backend.

## Visao geral

Este repositorio representa uma nova variacao do projeto original, criada para consolidar uma base tecnica mais coerente antes da continuidade das proximas funcionalidades.

O sistema esta sendo estruturado como uma aplicacao de gestao contratual com suporte a:

- autenticacao e autorizacao por perfil
- cadastro e gestao de usuarios
- parceiros e produtos
- certames e processos de selecao
- contratos principais e vinculados
- partes e produtos associados ao contrato
- aditivos contratuais
- documentacao arquitetural centralizada

## Objetivos desta variacao

- padronizar os modulos ja implementados
- reduzir divergencias entre controllers, services e repositories
- fortalecer regras de dominio e integridade
- preparar o backend para crescimento dos modulos restantes
- introduzir renovacao de sessao com refresh token
- manter uma base mais segura para futura interface web

## Stack atual

### Backend

- Node.js
- TypeScript
- Express
- Prisma
- PostgreSQL
- Zod
- JWT

### Infra local

- Docker Compose
- PostgreSQL

## Estado atual

Ja implementado no backend:

- autenticacao com JWT
- renovacao de sessao com refresh token
- troca de senha propria e administrativa
- perfis `ADMIN`, `EDITOR` e `VIEWER`
- modulo de usuarios
- modulo de parceiros
- modulo de produtos
- modulo de certames e processos de selecao
- modulo de contratos
- modulo de partes do contrato
- modulo de produtos do contrato
- modulo de aditivos contratuais
- modulo de documentos contratuais

Ainda em evolucao:

- frontend
- auditoria funcional completa
- integracoes externas
- dashboards e visoes gerenciais

No modulo de documentos, a validacao de PDF e atualmente metadata-first:
o backend valida `mimeType` e extensao do `fileName`, mas a verificacao real do
conteudo do arquivo dependera da futura integracao de upload/storage.

Nos certames, o ciclo de vida atual contempla:
`PLANNED -> PUBLISHED -> OPEN -> EVALUATION -> AWARDED -> APPROVED -> CLOSED`,
com possibilidade de cancelamento controlado. Contratos podem ser vinculados a
processos fechados, mas nao a processos cancelados.

## Arquitetura

O backend segue uma organizacao modular por dominio:

```text
routes -> controller -> service -> repository -> Prisma/PostgreSQL
```

Documentos de apoio:

- `docs/system-architecture.md`
- `docs/system-architecture-diagram.md`
- `docs/architecture-as-is-to-be.md`

## Autenticacao

O login retorna:

- `token`
- `accessToken`
- `refreshToken`
- `mustChangePassword`
- `passwordExpired`

Fluxo atual:

1. O usuario faz login e recebe `accessToken` + `refreshToken`.
2. O `accessToken` e usado nas rotas autenticadas.
3. Quando expira, o cliente chama `POST /auth/refresh` com o `refreshToken`.
4. O backend revoga o refresh token anterior e emite um novo par de tokens.
5. O logout revoga o refresh token atual.
6. Se a senha estiver vencida ou marcada para troca obrigatoria, o sistema
   bloqueia as rotas de negocio ate a atualizacao da senha.

## Politica de senhas

- senhas devem ter no minimo 8 caracteres
- senhas devem conter ao menos uma letra maiuscula, um numero e um caractere especial
- usuarios novos recebem senha temporaria aleatoria
- a senha inicial deve ser trocada no primeiro acesso
- o sistema exige troca periodica de senha
- a nova senha nao pode ser igual a senha atual nem a imediatamente anterior
- `ADMIN` pode alterar a senha de qualquer usuario
- reset administrativo de senha exige nova troca no primeiro acesso seguinte
- todo usuario pode alterar a propria senha
- `ADMIN` pode excluir usuarios

## Principais rotas de autenticacao

- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `POST /auth/change-password`
- `GET /auth/me`

## Principais rotas de usuarios

- `POST /users`
- `GET /users`
- `PATCH /users/:id`
- `PATCH /users/:id/password`
- `DELETE /users/:id`

## Como rodar o projeto

### 1. Subir a infraestrutura

```bash
docker compose up -d
```

### 2. Entrar na API

```bash
cd api
```

### 3. Instalar dependencias

```bash
npm install
```

### 4. Gerar o client do Prisma

```bash
npx prisma generate
```

### 5. Aplicar migrations

```bash
npx prisma migrate dev
```

### 6. Rodar em desenvolvimento

```bash
npm run dev
```

### 7. Rodar os testes

```bash
npm test
```

## Variaveis de ambiente esperadas

Exemplo de variaveis importantes para a API:

```env
DATABASE_URL=
JWT_SECRET=
ACCESS_TOKEN_EXPIRES_IN=1h
REFRESH_TOKEN_TTL_DAYS=30
PASSWORD_MAX_AGE_DAYS=90
AUTH_RATE_LIMIT_WINDOW_MS=60000
AUTH_RATE_LIMIT_MAX_REQUESTS=10
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Use [api/.env.example](/F:/dev/projects/javascript/codex-contracts-manager/api/.env.example) como base para criar o `.env` local da API.

## CORS

O backend usa whitelist de origens para navegadores.

- por padrao em desenvolvimento, aceita `http://localhost:5173` e `http://127.0.0.1:5173`
- para outros ambientes, configure `CORS_ALLOWED_ORIGINS` com uma lista separada por virgula
- chamadas sem header `Origin`, como Postman, Insomnia e scripts server-to-server, continuam permitidas

## Diretrizes desta baseline

Esta variacao prioriza:

- consistencia antes de volume de features
- regras de dominio explicitas
- contrato HTTP previsivel
- modularidade para crescimento futuro
- documentacao suficiente para facilitar continuidade

## Proximos passos sugeridos

- estruturar o frontend
- implementar modulo de documentos
- adicionar testes automatizados
- expandir auditoria
- definir integracao com armazenamento de arquivos
- preparar estrategia de deploy

## Status

Projeto em desenvolvimento ativo.
Esta baseline representa a fundacao da nova linha evolutiva do sistema.
