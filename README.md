# AdMirabilis Contracts

Evolução do sistema de gestão contratual da AMN com foco em consistência arquitetural, segurança de autenticação e evolução progressiva para um produto interno utilizável.

## Visão geral

Este repositório representa uma nova variação do projeto original, criada para consolidar uma base técnica mais coerente antes da continuidade das próximas funcionalidades.

O sistema está sendo estruturado como uma aplicação de gestão contratual com suporte a:

- autenticação e autorização por perfil
- cadastro e gestão de usuários
- parceiros e produtos
- certames e processos de seleção
- contratos principais e vinculados
- partes e serviços associados ao contrato
- aditivos contratuais
- documentos contratuais
- auditoria operacional e administrativa
- documentação arquitetural centralizada

## Objetivos desta variação

- padronizar os módulos já implementados
- reduzir divergências entre controllers, services e repositories
- fortalecer regras de domínio e integridade
- preparar o backend para crescimento dos módulos restantes
- introduzir renovação de sessão com refresh token
- evoluir o frontend para um painel operacional interno
- manter uma base mais segura para evolução futura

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

### Frontend

- Vue 3
- Vite
- Pinia
- Vue Router

## Estado atual

Já implementado no backend:

- autenticação com JWT
- renovação de sessão com refresh token
- troca de senha própria e administrativa
- perfis `ADMIN`, `EDITOR` e `VIEWER`
- módulo de usuários
- módulo de parceiros
- módulo de produtos
- módulo de certames e processos de seleção
- módulo de contratos
- módulo de partes do contrato
- módulo de produtos do contrato
- módulo de aditivos contratuais
- módulo de documentos contratuais
- módulo de auditoria com filtros para `ADMIN`
- testes automatizados para fluxos centrais

Já implementado no frontend:

- login funcional
- troca obrigatória de senha
- shell autenticado
- dashboard operacional inicial
- usuários
- parceiros
- serviços
- certames
- contratos
- detalhe do contrato com partes, serviços, aditivos e documentos
- auditoria para `ADMIN`

Ainda em evolução:

- dashboard com visão gerencial e operacional real
- criação rápida contextual de entidades relacionadas
- upload e armazenamento real de arquivos
- integrações externas
- segregação por domínio/setor

No módulo de documentos, a validação de PDF é atualmente metadata-first:
o backend valida `mimeType` e extensão do `fileName`, mas a verificação real do
conteúdo do arquivo dependerá da futura integração de upload/storage.

Nos certames, o ciclo de vida atual contempla:
`PLANNED -> PUBLISHED -> OPEN -> EVALUATION -> AWARDED -> APPROVED -> CLOSED`,
com possibilidade de cancelamento controlado. Contratos podem ser vinculados a
processos fechados, mas não a processos cancelados.

## ExportaÃ§Ã£o CSV e evoluÃ§Ã£o futura

No estado atual do MVP, a exportaÃ§Ã£o CSV Ã© realizada no frontend a partir da
lista jÃ¡ carregada na tela, respeitando os filtros e a ordenaÃ§Ã£o visÃ­veis para
o usuÃ¡rio.

Essa decisÃ£o atende bem ao objetivo de exportar rapidamente "o que estou vendo
agora", com baixo acoplamento e boa aderÃªncia ao uso operacional do MVP.

Como evoluÃ§Ã£o futura, os mÃ³dulos mais crÃ­ticos devem ganhar exportaÃ§Ã£o dedicada
no backend, especialmente contratos, certames e auditoria. Isso permitirÃ¡
tratar bases maiores com mais eficiÃªncia e reforÃ§ar governanÃ§a de colunas e
permissÃµes.

## Arquitetura

O backend segue uma organização modular por domínio:

```text
routes -> controller -> service -> repository -> Prisma/PostgreSQL
```

Documentos de apoio:

- `docs/system-architecture.md`
- `docs/system-architecture-diagram.md`
- `docs/architecture-as-is-to-be.md`

## Autenticação

O login retorna:

- `token`
- `accessToken`
- `refreshToken`
- `mustChangePassword`
- `passwordExpired`

Fluxo atual:

1. O usuário faz login e recebe `accessToken` + `refreshToken`.
2. O `accessToken` é usado nas rotas autenticadas.
3. Quando expira, o cliente chama `POST /auth/refresh` com o `refreshToken`.
4. O backend revoga o refresh token anterior e emite um novo par de tokens.
5. O logout revoga o refresh token atual.
6. Se a senha estiver vencida ou marcada para troca obrigatoria, o sistema
   bloqueia as rotas de negocio ate a atualizacao da senha.

## Política de senhas

- senhas devem ter no mínimo 8 caracteres
- senhas devem conter ao menos uma letra maiúscula, um número e um caractere especial
- usuários novos recebem senha temporária aleatória
- a senha inicial deve ser trocada no primeiro acesso
- o sistema exige troca periódica de senha
- a nova senha não pode ser igual à senha atual nem à imediatamente anterior
- `ADMIN` pode alterar a senha de qualquer usuário
- reset administrativo de senha exige nova troca no primeiro acesso seguinte
- todo usuário pode alterar a própria senha
- `ADMIN` pode excluir usuários

## Principais rotas de autenticação

- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `POST /auth/change-password`
- `GET /auth/me`

## Principais rotas de usuários

- `POST /users`
- `GET /users`
- `PATCH /users/:id`
- `PATCH /users/:id/password`
- `DELETE /users/:id`
- `GET /audit-logs`

## Como rodar o projeto

### 1. Subir a infraestrutura

```bash
docker compose up -d
```

### 2. Entrar na API

```bash
cd api
```

### 3. Instalar dependências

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

### 8. Rodar o frontend

```bash
cd ../web
npm install
npm run dev
```

## Variáveis de ambiente esperadas

Exemplo de variáveis importantes para a API:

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

Use [api/.env.example](/F:/dev/projects/javascript/codex-contracts-manager/api/.env.example) como base para criar o `.env` local da API e [web/.env.example](/F:/dev/projects/javascript/codex-contracts-manager/web/.env.example) para o frontend.

## CORS

O backend usa whitelist de origens para navegadores.

- por padrão em desenvolvimento, aceita `http://localhost:5173` e `http://127.0.0.1:5173`
- para outros ambientes, configure `CORS_ALLOWED_ORIGINS` com uma lista separada por vírgula
- chamadas sem header `Origin`, como Postman, Insomnia e scripts server-to-server, continuam permitidas

## Diretrizes desta baseline

Esta variação prioriza:

- consistência antes de volume de features
- regras de domínio explícitas
- contrato HTTP previsivel
- modularidade para crescimento futuro
- frontend operacional orientado a fluxo
- documentação suficiente para facilitar continuidade

## Próximos passos sugeridos

- evoluir o dashboard para visão operacional real
- simplificar fluxos com criação rápida contextual
- ajustar datas de negócio para operar sem hora implícita
- expandir validações e imutabilidades conforme uso real
- definir integração com armazenamento de arquivos
- preparar estratégia de deploy

## Status

Projeto em desenvolvimento ativo.
Esta baseline representa a fundação da nova linha evolutiva do sistema.
