# AMContracts

Sistema interno de gestao contratual com backend em Node.js/Express/TypeScript, frontend em Vue 3 e infraestrutura local baseada em PostgreSQL + MinIO.

## Stack

- Backend: Node.js, Express, TypeScript, Prisma, PostgreSQL
- Frontend: Vue 3, Vite, Pinia, Vue Router
- Storage: MinIO (S3 compativel)
- Infra local: Docker Compose

## Estrutura

- `api`: backend, Prisma, migracoes e seed
- `web`: frontend Vue 3
- `docs`: documentacao funcional e arquitetural

## Execucao local

O frontend continua fora do Docker.

O ambiente local recomendado agora fica assim:

1. `postgres`, `minio`, `minio-init` e `api` sobem via Docker Compose
2. o frontend roda localmente com Vite em `http://localhost:5173`

## Arquivos de ambiente

- `.env.example`: referencia do ambiente raiz legado/local
- `.env.docker.example`: referencia do ambiente Docker
- `.env.docker`: arquivo local do ambiente Docker, nao versionado
- `api/.env.example`: referencia do ambiente local da API fora do Docker
- `api/.env.test.example`: referencia do ambiente de testes da API

Para preparar o ambiente Docker pela primeira vez:

```powershell
Copy-Item .env.docker.example .env.docker
```

Revise principalmente:

- `JWT_SECRET`
- `SEED_ADMIN_PASSWORD`
- `FRONTEND_BASE_URL`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASSWORD`

As configuracoes de e-mail da recuperacao de senha, quando a API roda em Docker, devem ser preenchidas no `.env.docker`.

Antes de editar qualquer arquivo de ambiente, consulte:

- `docs/getting-started/configuration-guide.md`

## Subir com Docker

Na raiz do projeto:

```powershell
docker compose up --build
```

Servicos esperados:

- API: `http://localhost:3000`
- Healthcheck: `http://localhost:3000/health`
- Frontend local: `http://localhost:5173`
- MinIO API: `http://localhost:9000`
- MinIO Console: `http://localhost:9001`
- PostgreSQL: `localhost:5432`

O Compose:

- sobe `postgres:16`
- sobe `minio/minio:latest`
- cria o bucket `contracts-documents`
- executa `npx prisma migrate deploy` no startup da API

## Primeira Rodada

Na primeira vez em uma maquina nova, siga esta ordem:

1. crie `.env.docker` a partir de `.env.docker.example`
2. ajuste pelo menos `JWT_SECRET` e `SEED_ADMIN_PASSWORD`
3. suba o ambiente com `docker compose up --build -d`
4. rode o seed manualmente:

```powershell
docker compose exec api sh -lc "npm run seed"
```

Esse passo inicial:

- cria o admin inicial, se ele ainda nao existir
- cria o parceiro institucional padrao, se ele ainda nao existir
- nao deve ser pulado se voce quiser entrar no sistema com a base vazia

## Frontend local

Em outro terminal:

```powershell
cd web
npm install
npm run dev
```

Se quiser expor explicitamente na rede local:

```powershell
npm run dev -- --host 0.0.0.0 --port 5173
```

## Seed e bootstrap no ambiente Docker

O ambiente Docker nao executa seed automaticamente na subida normal da API.

Isso foi mantido assim para evitar repopulacao indevida a cada restart.

### Popular manualmente

```powershell
docker compose exec api sh -lc "npm run seed"
```

Esse comando:

- cria o parceiro institucional padrao se ele ainda nao existir
- cria o usuario admin inicial se ele ainda nao existir
- preserva dados existentes quando o seed ja tiver sido aplicado

Credenciais padrao do seed Docker:

- e-mail: `admin@contracts.local`
- senha: valor definido em `SEED_ADMIN_PASSWORD` no seu `.env.docker`

### Resetar e repopular

```powershell
docker compose exec api sh -lc "npm run bootstrap"
```

Importante:

- `npm run bootstrap` e destrutivo para os dados do banco
- use apenas quando quiser zerar a base local deliberadamente

## Desenvolvimento local da API fora do Docker

Se quiser rodar a API localmente fora do container, mantenha a infraestrutura em Docker e use o ambiente da pasta `api`.

```powershell
cd api
npm install
npm run bootstrap
npm run dev
```

Nesse modo, a API usa `api/.env` e continua apontando para `localhost`.

## Testes da API

```powershell
cd api
npm test
```

Os testes usam banco isolado definido por `api/.env.test`.

## Recuperacao de senha por e-mail

O backend suporta recuperacao de senha com link enviado por e-mail.

No ambiente Docker atual, configure essas variaveis em `.env.docker`:

- `FRONTEND_BASE_URL`
- `MAIL_FROM`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASSWORD`
- `PASSWORD_RESET_TTL_MINUTES`

Se a API estiver rodando fora do Docker, as mesmas variaveis devem ser definidas em `api/.env`.

O link enviado aponta para o frontend em `FRONTEND_BASE_URL` e a redefinicao e concluida pela tela publica `/reset-password`.

Se o ambiente de homologacao estiver sem SMTP configurado, a API devolve o link de redefinicao na propria resposta para uso manual.

## MinIO

Credenciais padrao do ambiente local Docker:

- usuario: `minioadmin`
- senha: `minioadmin`

Bucket esperado:

- `contracts-documents`

## Documentacao adicional

- `docs/README.md`
- `docs/getting-started/configuration-guide.md`
- `docs/architecture/system-architecture.md`
- `docs/architecture/document-storage-architecture.md`
- `docs/domain/contract-domain-model.md`
- `SETUP-NOVA-MAQUINA.md`

## Observacoes

- O frontend nao foi dockerizado por decisao de projeto.
- O ambiente Docker foi pensado para teste local e homologacao simples.
- A execucao local sem Docker continua suportada no backend.
