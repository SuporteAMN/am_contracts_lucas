# AMContracts

Sistema interno de gestao contratual com backend em Node.js/Express/TypeScript, frontend em Vue 3 e infraestrutura local baseada em PostgreSQL + MinIO.

## Stack

- Backend: Node.js, Express, TypeScript, Prisma, PostgreSQL
- Frontend: Vue 3, Vite, Pinia, Vue Router
- Storage: MinIO (S3 compativel)
- Infra local: Docker Compose
- Observabilidade tecnica: `SystemErrorLog` persistido em PostgreSQL

## Estrutura

- `api`: backend, Prisma, migracoes e seed
- `web`: frontend Vue 3
- `docs`: documentacao funcional e arquitetural
- `memory.md`: memoria operacional viva para continuidade entre maquinas e sessoes

## Continuidade entre maquinas

Para nao depender do historico local de conversas do Codex:

- registre contexto operacional e acordos em `memory.md`
- registre decisoes duraveis em `docs/decisions.md`
- use `docs/handoff-template.md` ao pausar ou transferir trabalho

Esses arquivos sao a memoria compartilhavel do projeto e devem ser atualizados sempre que uma conversa gerar uma decisao importante.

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

Se quiser o caminho mais simples em Windows PowerShell, use o instalador automatizado:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-containerized.ps1
```

Revise principalmente:

- `JWT_SECRET`
- `SEED_ADMIN_PASSWORD`
- `FRONTEND_BASE_URL`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASSWORD`

As configuracoes de e-mail usadas na recuperacao de senha e no envio de credenciais iniciais, quando a API roda em Docker, devem ser preenchidas no `.env.docker`.

Regras importantes para SMTP:

- `SMTP_USER` e `SMTP_PASSWORD` devem ser preenchidos juntos, ou deixados ambos em branco
- segredos reais de SMTP devem existir apenas nos arquivos locais `.env.docker` ou `api/.env`
- arquivos `.example` devem conter somente valores de exemplo
- em hosts com inspecao TLS local, a API em Docker pode precisar de `NODE_EXTRA_CA_CERTS`; veja `docs/getting-started/mail-server-config.md`
- em ambientes Windows com antivirus, proxy corporativo ou inspecao HTTPS/TLS, o envio SMTP pode exigir a confianca na CA local desse ambiente; isso e um contorno de infraestrutura local, nao um defeito do produto

Antes de editar qualquer arquivo de ambiente, consulte:

- `docs/getting-started/configuration-guide.md`
- `docs/getting-started/configuration-consistency-matrix.md`
- `docs/getting-started/mail-server-config.md`
- `docs/getting-started/containerized-installation-step-by-step.md`

## Instalar dependencias locais

Mesmo quando a API roda em Docker, vale instalar as dependencias locais para usar scripts, testes e comandos de suporte fora do container.

```powershell
cd api
npm install
cd ..
cd web
npm install
cd ..
```

Observacao:

- o `npm install` da API e obrigatorio para quem vai rodar `npm test`, `npm run dev`, `npm run bootstrap` ou outros comandos locais na pasta `api`
- para apenas subir `docker compose up --build`, o container da API instala as dependencias internamente durante o build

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

## Acesso em rede e CORS

Para testar o frontend a partir de outra maquina na rede local:

- abra o frontend usando o IP da maquina hospedeira, nao `localhost`
- a API deve estar acessivel em `http://IP_DA_MAQUINA:3000`
- o frontend deve estar acessivel em `http://IP_DA_MAQUINA:5173`

O projeto ja contem os ajustes necessarios para esse cenario:

- o CORS do backend aceita `localhost`, `127.0.0.1` e origens de rede local privada na porta `5173`
- o frontend resolve automaticamente a URL base da API usando o mesmo host da pagina atual e a porta `3000`, quando `VITE_API_BASE_URL` nao estiver definido

Implementacao no codigo:

- backend CORS: `api/src/config/cors.ts`
- fallback da URL da API no frontend: `web/src/services/api.ts`

Se ainda houver falha de acesso pela rede, verifique tambem:

- firewall liberando as portas `3000` e `5173`
- se o frontend foi iniciado com `npm run dev -- --host 0.0.0.0 --port 5173`
- se a maquina cliente esta acessando o IP correto do host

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

Guia especifico de configuracao de SMTP:

- `docs/getting-started/mail-server-config.md`

O backend suporta:

- recuperacao de senha com link enviado por e-mail
- envio de credenciais iniciais quando um administrador cria um novo usuario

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

Se o ambiente de homologacao estiver sem SMTP configurado:

- a recuperacao publica de senha nao exibe link de redefinicao e orienta o usuario a contatar um administrador
- a criacao administrativa de usuarios entra em fallback manual e mostra a senha temporaria ao administrador para entrega por canal seguro

Se houver configuracao parcial ou invalida de e-mail, a API responde `503` para evitar fallback silencioso em ambiente quebrado.

Se o SMTP estiver configurado, mas a entrega falhar no momento do envio:

- a API retorna erro explicito para o administrador
- a criacao de usuario e revertida
- a reemissao de acesso inicial restaura a credencial anterior
- a recuperacao de senha invalida o token emitido naquela tentativa

Observacao operacional:

- se o envio funcionar apenas com o antivirus desabilitado, o problema mais provavel e a interceptacao TLS no host onde a API esta rodando
- isso deve ser tratado conforme a infraestrutura local, normalmente com CA adicional confiada no container ou com execucao em ambiente sem inspecao TLS

## MinIO

Credenciais do ambiente local Docker:

- usuario root do MinIO: valor de `MINIO_ROOT_USER` em `.env.docker`
- senha root do MinIO: valor de `MINIO_ROOT_PASSWORD` em `.env.docker`
- usuario: valor de `MINIO_ACCESS_KEY` em `.env.docker`
- senha: valor de `MINIO_SECRET_KEY` em `.env.docker`

Regra importante:

- `MINIO_ROOT_USER` = `MINIO_ACCESS_KEY`
- `MINIO_ROOT_PASSWORD` = `MINIO_SECRET_KEY`

Bucket esperado:

- `contracts-documents`

## Documentacao adicional

- `docs/README.md`
- `docs/getting-started/configuration-guide.md`
- `docs/getting-started/configuration-consistency-matrix.md`
- `docs/getting-started/mail-server-config.md`
- `docs/getting-started/containerized-installation-step-by-step.md`
- `docs/architecture/system-architecture.md`
- `docs/architecture/technical-observability.md`
- `docs/architecture/document-storage-architecture.md`
- `docs/domain/contract-domain-model.md`
- `SETUP-NOVA-MAQUINA.md`

## Observabilidade tecnica

O backend agora possui um subsistema proprio de registro de falhas tecnicas:

- model Prisma: `SystemErrorLog`
- helper central: `api/src/utils/captureSystemError.ts`
- API administrativa: `GET /system-error-logs`, `GET /system-error-logs/:id`, `PATCH /system-error-logs/:id/status`

Esse recurso e separado de `AuditLog`:

- `AuditLog` continua como trilha funcional e negocial
- `SystemErrorLog` cobre falhas tecnicas, erros operacionais e integracoes

Integracoes iniciais ja ativas:

- middleware global de erro HTTP
- autenticacao
- envio de e-mail
- storage/documentos
- bootstrap critico do backend

Detalhamento arquitetural:

- `docs/architecture/technical-observability.md`

## Observacoes

- O frontend nao foi dockerizado por decisao de projeto.
- O ambiente Docker foi pensado para teste local e homologacao simples.
- A execucao local sem Docker continua suportada no backend.
