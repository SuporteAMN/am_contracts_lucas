# AdMirabilis Contracts

Evolução do sistema de gestão contratual da AMN, com foco em consistência arquitetural, segurança de autenticação e evolução progressiva para um produto interno utilizável.

## Visão geral

Este repositório representa uma nova variação do projeto original, criada para consolidar uma base técnica mais coerente antes da continuidade das próximas funcionalidades.

O sistema está sendo estruturado como uma aplicação de gestão contratual com suporte a:

- autenticação e autorização por perfil
- cadastro e gestão de usuários
- parceiros e serviços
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
- MinIO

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
- módulo de serviços
- módulo de certames e processos de seleção
- módulo de contratos
- módulo de partes do contrato
- módulo de serviços do contrato
- módulo de aditivos contratuais com ajustes estruturados
- histórico estruturado de contratos (`ContractEvent`)
- módulo de documentos contratuais
- módulo de auditoria com filtros para `ADMIN`
- criação automática da AMN como parte contratante em contratos principais
- testes automatizados para fluxos centrais

Já implementado no frontend:

- login funcional
- troca obrigatória de senha
- shell autenticado
- dashboard operacional refinado com foco em vencimentos, base ativa e apoio a reports
- usuários
- parceiros
- serviços
- certames
- contratos
- detalhe do contrato com partes, serviços, aditivos e documentos
- upload real de documentos para MinIO com metadados em PostgreSQL
- auditoria para `ADMIN`
- ordenação nas tabelas principais
- exportação CSV das listas visíveis
- exportação Excel formatada de contratos vigentes para apoio operacional
- criação rápida contextual de certame, parceiro e serviço
- cards de cadastro recolhidos por padrão nos módulos operacionais principais
- dashboard e detalhe do contrato com estados de carregamento e vazio mais claros
- limpeza rápida de filtros nas listagens principais
- paginação local inicial na auditoria
- refinamento final da tela de login com microcopy e mostrar/ocultar senha

Ainda em evolução:

- dashboard com drill-down e relatórios adicionais
- integrações externas
- segregação por domínio ou setor
- exportação dedicada no backend para módulos críticos
- decomposição do número do contrato em sequencial e ano para validação, filtro e ordenação mais precisos
- revisão completa de segurança da informação e programação defensiva

No módulo de documentos, o backend agora recebe upload multipart, valida o
arquivo, calcula checksum, persiste o binário no MinIO e grava no PostgreSQL
apenas os metadados e a referência ao objeto armazenado.

Nos contratos principais, o backend já pode incluir automaticamente a AMN como
parte contratante principal, desde que o parceiro institucional
`Associação Abrigo do Marinheiro - AMN` exista na base. O `seed.ts` agora
garante essa entidade institucional por padrão.

Nos aditivos contratuais, o frontend já opera `signedAt` e `effectiveDate` como
datas civis (sem horário implícito), alinhando essa experiência ao restante do
domínio administrativo.

Nos certames, o ciclo de vida atual contempla:

`PLANNED -> PUBLISHED -> OPEN -> EVALUATION -> AWARDED -> APPROVED -> CLOSED`

com possibilidade de cancelamento controlado. Contratos podem ser vinculados a processos fechados, mas não a processos cancelados.

## Exportação CSV

No estado atual do MVP, a exportação CSV é realizada no frontend a partir da lista já carregada na tela, respeitando os filtros e a ordenação visíveis para o usuário.

Essa decisão atende bem ao objetivo de exportar rapidamente "o que estou vendo agora", com baixo acoplamento e boa aderência ao uso operacional do MVP.

Essa abordagem é adequada para:

- volume pequeno ou médio de registros
- exportação do conjunto já listado na interface
- uso operacional imediato no MVP

Como evolução futura, os módulos mais críticos devem ganhar exportação dedicada no backend, especialmente:

- contratos
- certames
- auditoria

Isso permitirá tratar bases maiores com mais eficiência, reforçar governança de colunas e permissões e suportar exportações institucionais mais robustas.

## Relatório operacional de vigências

O sistema também oferece exportação em Excel formatado para contratos vigentes,
gerada sob demanda no backend e entregue diretamente ao usuário.

Essa exportação:

- considera contratos principais ativos ou suspensos
- ordena por vencimento mais próximo
- destaca faixas de criticidade visual por prazo
- inclui contratado, vencimento e dias restantes
- não persiste arquivo em banco, apenas entrega o download local

## Arquitetura

O backend segue uma organização modular por domínio:

```text
routes -> controller -> service -> repository -> Prisma/PostgreSQL
```

Documentos de apoio:

- `docs/system-architecture.md`
- `docs/system-architecture-diagram.md`
- `docs/architecture-as-is-to-be.md`
- `docs/contract-domain-model.md`
- `docs/document-storage-architecture.md`
- `docs/frontend-ux-review.md`

## Decisão de domínio contratual

O contrato não é tratado como entidade versionada no estilo `v1`, `v2` ou
`v3`.

No estado atual do domínio:

- `Contract` é a entidade principal
- mudanças formais ocorrem por `Amendment`
- efeitos estruturados do aditivo são representados por `AmendmentAdjust`
- a rastreabilidade histórica do contrato ocorre por `ContractEvent`
- `Document` representa a evidência documental do contrato original ou do aditivo
- os binários ficam em object storage, e o banco guarda apenas metadados

Isso permite preservar a semântica jurídica do contrato original sem cair em um
modelo simplista de “editar contrato diretamente e pronto”.

O detalhamento completo dessa decisão está em
`docs/contract-domain-model.md`.

## Autenticação

O login retorna:

- `token`
- `accessToken`
- `refreshToken`
- `mustChangePassword`
- `passwordExpired`

Fluxo atual:

1. O usuário faz login e recebe `accessToken` e `refreshToken`.
2. O `accessToken` é usado nas rotas autenticadas.
3. Quando ele expira, o cliente chama `POST /auth/refresh` com o `refreshToken`.
4. O backend revoga o refresh token anterior e emite um novo par de tokens.
5. O logout revoga o refresh token atual.
6. Se a senha estiver vencida ou marcada para troca obrigatória, o sistema bloqueia as rotas de negócio até a atualização da senha.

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

### 2. Instalar e subir a API

```bash
cd api
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

### 3. Rodar os testes da API

```bash
cd api
npm test
```

### 4. Instalar e subir o frontend

```bash
cd web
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
DOCUMENT_STORAGE_PROVIDER=MINIO
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin123
MINIO_BUCKET=contracts-documents
MAX_UPLOAD_SIZE=10485760
ALLOWED_DOCUMENT_MIME_TYPES=application/pdf
```

Use `api/.env.example` como base para criar o `.env` local da API e `web/.env.example` para o frontend.

## CORS

O backend usa whitelist de origens para navegadores.

- por padrão em desenvolvimento, aceita `http://localhost:5173` e `http://127.0.0.1:5173`
- para outros ambientes, configure `CORS_ALLOWED_ORIGINS` com uma lista separada por vírgula
- chamadas sem header `Origin`, como Postman, Insomnia e scripts server-to-server, continuam permitidas

## Diretrizes desta baseline

Esta variação prioriza:

- consistência antes de volume de features
- regras de domínio explícitas
- contrato HTTP previsível
- modularidade para crescimento futuro
- frontend operacional orientado a fluxo
- documentação suficiente para facilitar continuidade

## Próximos passos sugeridos

- conduzir revisão de segurança da informação e programação defensiva
- ampliar validações e imutabilidades conforme o uso real
- preparar estratégia de deploy
- expandir a segregação de acesso por domínio ou setor
- migrar exportações críticas para endpoints dedicados no backend

## Status

Projeto em desenvolvimento ativo.

Esta baseline representa a fundação da nova linha evolutiva do sistema e a base da versão `v0.3.0-mvp`.
