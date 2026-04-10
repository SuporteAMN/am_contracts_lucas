# Guia de Configuração

Este guia explica quais arquivos de configuração existem no projeto, quando cada um é usado, quais variáveis precisam ser alteradas e como elas se relacionam.

## Modos de execução

O projeto hoje suporta três modos principais:

1. Docker para backend e infraestrutura, com frontend fora do Docker
2. API fora do Docker, usando PostgreSQL e MinIO em Docker
3. Testes automatizados da API

## Mapa de arquivos

### Raiz do projeto

- `.env.docker`
  Arquivo local principal para `docker compose`
- `.env.docker.example`
  Modelo para criar o `.env.docker`
- `.env.example`
  Referência legada/auxiliar da raiz; não é o ponto de partida recomendado

### Backend

- `api/.env`
  Arquivo local da API quando ela roda fora do Docker
- `api/.env.example`
  Modelo para criar `api/.env`
- `api/.env.test`
  Arquivo local dos testes automatizados
- `api/.env.test.example`
  Modelo para criar `api/.env.test`

### Frontend

- `web/.env`
  Opcional; só use se quiser forçar manualmente a URL da API
- `web/.env.example`
  Modelo para criar `web/.env`

## Qual arquivo é usado em cada cenário

### Cenário 1: Docker para API + infraestrutura

Arquivos relevantes:

- `.env.docker`
- `docker-compose.yml`

Comando típico:

```powershell
docker compose up --build
```

Neste modo:

- o PostgreSQL roda no serviço `postgres`
- o MinIO roda no serviço `minio`
- a API roda no serviço `api`
- o frontend continua fora do Docker

Regra importante:

- dentro do Docker, a API não deve usar `localhost` para banco ou MinIO
- por isso, `DATABASE_URL` usa host `postgres`
- por isso, `MINIO_ENDPOINT` usa `minio`

### Cenário 2: API fora do Docker

Arquivos relevantes:

- `api/.env`
- `api/.env.example`

Comandos típicos:

```powershell
docker compose up -d postgres minio minio-init
cd api
npm install
npm run dev
```

Neste modo:

- a API roda na máquina host
- o banco e o MinIO continuam em Docker
- a API acessa tudo via `localhost`

Regra importante:

- fora do Docker, a API deve usar `localhost` em `DATABASE_URL` e `MINIO_ENDPOINT`

### Cenário 3: Testes da API

Arquivos relevantes:

- `api/.env.test`
- `api/.env.test.example`

Comando típico:

```powershell
cd api
npm test
```

Regra importante:

- o banco de testes deve ser separado do banco de homologação/local

## Relações entre variáveis

### Banco de dados

`DATABASE_URL`

Regra:

- no Docker: host `postgres`
- fora do Docker: host `localhost`
- em testes: banco dedicado, como `am_contracts_test`

### MinIO

Variáveis:

- `MINIO_ENDPOINT`
- `MINIO_PORT`
- `MINIO_ACCESS_KEY`
- `MINIO_SECRET_KEY`
- `MINIO_BUCKET`
- `MINIO_USE_SSL`
- `MINIO_REGION`
- `MINIO_FORCE_PATH_STYLE`

Regras:

- no Docker, `MINIO_ENDPOINT=minio`
- fora do Docker, `MINIO_ENDPOINT=localhost`
- `MINIO_ACCESS_KEY` e `MINIO_SECRET_KEY` da API precisam corresponder às credenciais reais do MinIO em uso
- `MINIO_BUCKET` precisa ser o mesmo bucket que o projeto espera gravar e ler
- `MINIO_FORCE_PATH_STYLE=true` deve permanecer assim para compatibilidade com MinIO

### Seed

Variáveis:

- `SEED_ADMIN_NAME`
- `SEED_ADMIN_EMAIL`
- `SEED_ADMIN_PASSWORD`
- `DEFAULT_CONTRACTING_PARTNER_NAME`

Regras:

- `SEED_ADMIN_PASSWORD` é obrigatória para `npm run seed`
- o seed é idempotente: mantém admin e parceiro institucional se já existirem
- no Docker, o seed manual recomendado é:

```powershell
docker compose exec api sh -lc "npm run seed"
```

### Cookies e autenticação

Variáveis:

- `JWT_SECRET`
- `ACCESS_TOKEN_EXPIRES_IN`
- `REFRESH_TOKEN_TTL_DAYS`
- `REFRESH_TOKEN_COOKIE_NAME`
- `REFRESH_TOKEN_COOKIE_SECURE`
- `REFRESH_TOKEN_COOKIE_MAX_AGE_MS`

Regras:

- `JWT_SECRET` deve ser alterado em qualquer ambiente real
- `REFRESH_TOKEN_COOKIE_SECURE=true` só deve ser usado quando a aplicação estiver em HTTPS
- em ambiente HTTP local, mantenha `false`

### Recuperação de senha por e-mail

Variáveis:

- `FRONTEND_BASE_URL`
- `MAIL_FROM`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASSWORD`
- `PASSWORD_RESET_TTL_MINUTES`

Regras:

- quando a API roda em Docker, essas variáveis devem ser preenchidas em `.env.docker`
- quando a API roda fora do Docker, essas variáveis devem ser preenchidas em `api/.env`
- `FRONTEND_BASE_URL` deve apontar para a URL real do frontend acessada pelo usuário
- o link enviado por e-mail usa essa URL para abrir a tela pública `/reset-password`
- `MAIL_FROM` define o remetente exibido ao usuário
- `SMTP_*` devem refletir o servidor real de envio de e-mail
- `SMTP_USER` e `SMTP_PASSWORD` devem ser preenchidos juntos, ou deixados ambos em branco
- credenciais reais de SMTP devem existir apenas nos arquivos locais `.env.docker` ou `api/.env`, nunca nos `.example`
- em `NODE_ENV=test`, o projeto usa inbox em memória e não depende de SMTP externo
- em homologação sem SMTP nenhum configurado, a recuperação pública orienta o usuário a contatar um administrador
- se houver configuração parcial ou inválida de e-mail, a API responde `503` em vez de cair no fallback silenciosamente

As mesmas variáveis também são usadas para o envio de credenciais iniciais quando um administrador cria um novo usuário.

Regras adicionais:

- o fallback manual de credenciais iniciais é exibido apenas para o administrador autenticado
- a recuperação pública de senha não deve expor `resetUrl` quando SMTP não estiver configurado

### CORS e frontend em rede

Variáveis:

- `CORS_ALLOWED_ORIGINS`
- `VITE_API_BASE_URL`

Regras:

- `CORS_ALLOWED_ORIGINS` precisa incluir a origem real do frontend quando ela não for `localhost`
- se o frontend for acessado em `http://192.168.0.50:5173`, essa origem precisa ser permitida
- `VITE_API_BASE_URL` é opcional
- se `VITE_API_BASE_URL` não estiver definido, o frontend usa automaticamente o mesmo host da página atual e porta `3000`

Exemplos:

- página em `http://localhost:5173` -> API em `http://localhost:3000`
- página em `http://192.168.0.50:5173` -> API em `http://192.168.0.50:3000`

## O que precisa ser alterado obrigatoriamente

### Em `.env.docker`

- `JWT_SECRET`
- `SEED_ADMIN_PASSWORD`

Se a recuperação de senha por e-mail for usada no ambiente Docker, também revise:

- `FRONTEND_BASE_URL`
- `MAIL_FROM`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASSWORD`

### Em `api/.env`

- `JWT_SECRET`
- `SEED_ADMIN_PASSWORD`
- `MINIO_ACCESS_KEY`
- `MINIO_SECRET_KEY`

Se a API rodar fora do Docker com recuperação de senha por e-mail, também revise:

- `FRONTEND_BASE_URL`
- `MAIL_FROM`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASSWORD`

### Em `web/.env`

Nada é obrigatório por padrão.

Só crie esse arquivo se quiser forçar manualmente a URL da API.

## O que normalmente pode permanecer no default

- `ACCESS_TOKEN_EXPIRES_IN`
- `REFRESH_TOKEN_TTL_DAYS`
- `PASSWORD_MAX_AGE_DAYS`
- `AUTH_RATE_LIMIT_WINDOW_MS`
- `AUTH_RATE_LIMIT_MAX_REQUESTS`
- `ARTIFACT_RATE_LIMIT_WINDOW_MS`
- `ARTIFACT_RATE_LIMIT_MAX_REQUESTS`
- `MINIO_REGION`
- `MINIO_FORCE_PATH_STYLE`
- `MAX_UPLOAD_SIZE`
- `ALLOWED_DOCUMENT_MIME_TYPES`

## Cenários prontos

### Subida Docker completa

```powershell
Copy-Item .env.docker.example .env.docker
docker compose up --build
```

### Primeira carga do ambiente Docker

Depois da primeira subida em uma maquina nova, rode:

```powershell
docker compose exec api sh -lc "npm run seed"
```

Use esse passo quando a base ainda estiver vazia e voce quiser:

- criar o usuario administrador inicial
- criar o parceiro institucional padrao

Regra importante:

- esse seed inicial nao roda automaticamente no `docker compose up`
- ele depende de `SEED_ADMIN_PASSWORD` estar preenchida no `.env.docker`

### Popular base no Docker

```powershell
docker compose exec api sh -lc "npm run seed"
```

### Resetar base no Docker

```powershell
docker compose exec api sh -lc "npm run bootstrap"
```

### API local + infraestrutura Docker

```powershell
docker compose up -d postgres minio minio-init
cd api
Copy-Item .env.example .env
npm install
npm run dev
```

### Frontend local

```powershell
cd web
npm install
npm run dev -- --host 0.0.0.0 --port 5173
```

## Troubleshooting rápido

### O frontend abre, mas não autentica

Verifique:

- se a API está respondendo em `http://HOST:3000/health`
- se a origem do frontend está liberada em `CORS_ALLOWED_ORIGINS`
- se o navegador está chamando o host correto da API

### O seed falha

Verifique:

- se `SEED_ADMIN_PASSWORD` está definido
- se o banco está acessível
- se as migrações já foram aplicadas

### Upload falha no MinIO

Verifique:

- se `MINIO_ENDPOINT` corresponde ao modo de execução
- se `MINIO_ACCESS_KEY` e `MINIO_SECRET_KEY` batem com o MinIO ativo
- se o bucket esperado é o mesmo definido em `MINIO_BUCKET`
