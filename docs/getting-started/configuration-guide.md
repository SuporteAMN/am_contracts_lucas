# Guia de Configuracao

Este guia explica quais arquivos de configuracao existem no projeto, quando cada um e usado, quais variaveis precisam ser alteradas e como elas se relacionam.

Complementos uteis:

- `docs/getting-started/configuration-consistency-matrix.md`
- `docs/getting-started/mail-server-config.md`
- `README.md`
- `SETUP-NOVA-MAQUINA.md`

## Modos de execucao

O projeto hoje suporta tres modos principais:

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
  Referencia legada/auxiliar da raiz; nao e o ponto de partida recomendado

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
  Opcional; so use se quiser forcar manualmente a URL da API
- `web/.env.example`
  Modelo para criar `web/.env`

## Qual arquivo e usado em cada cenario

### Cenario 1: Docker para API + infraestrutura

Arquivos relevantes:

- `.env.docker`
- `docker-compose.yml`

Comando tipico:

```powershell
docker compose up --build
```

Neste modo:

- o PostgreSQL roda no servico `postgres`
- o MinIO roda no servico `minio`
- a API roda no servico `api`
- o frontend continua fora do Docker

Regras importantes:

- dentro do Docker, a API nao deve usar `localhost` para banco ou MinIO
- por isso, `DATABASE_URL` usa host `postgres`
- por isso, `MINIO_ENDPOINT` usa `minio`
- configuracoes de SMTP para recuperacao de senha e envio de credenciais devem ficar em `.env.docker`

### Cenario 2: API fora do Docker

Arquivos relevantes:

- `api/.env`
- `api/.env.example`

Comandos tipicos:

```powershell
docker compose up -d postgres minio minio-init
cd api
npm install
npm run dev
```

Neste modo:

- a API roda na maquina host
- o banco e o MinIO continuam em Docker
- a API acessa tudo via `localhost`

Regras importantes:

- fora do Docker, a API deve usar `localhost` em `DATABASE_URL` e `MINIO_ENDPOINT`
- configuracoes de SMTP para recuperacao de senha e envio de credenciais devem ficar em `api/.env`

### Cenario 3: Testes da API

Arquivos relevantes:

- `api/.env.test`
- `api/.env.test.example`

Comando tipico:

```powershell
cd api
npm test
```

Regra importante:

- o banco de testes deve ser separado do banco de homologacao/local

## Relacoes entre variaveis

### Banco de dados

`DATABASE_URL`

Regra:

- no Docker: host `postgres`
- fora do Docker: host `localhost`
- em testes: banco dedicado, como `am_contracts_test`

Se houver mudanca de senha do Postgres, confira tambem:

- `docker-compose.yml`
- `.env.docker`
- `api/.env`
- `api/.env.test`

### MinIO

Variaveis:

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
- `MINIO_ACCESS_KEY` e `MINIO_SECRET_KEY` da API precisam corresponder as credenciais reais do MinIO em uso
- `MINIO_BUCKET` precisa ser o mesmo bucket que o projeto espera gravar e ler
- `MINIO_FORCE_PATH_STYLE=true` deve permanecer assim para compatibilidade com MinIO

### Seed

Variaveis:

- `SEED_ADMIN_NAME`
- `SEED_ADMIN_EMAIL`
- `SEED_ADMIN_PASSWORD`
- `DEFAULT_CONTRACTING_PARTNER_NAME`

Regras:

- `SEED_ADMIN_PASSWORD` e obrigatoria para `npm run seed`
- o seed e idempotente: mantem admin e parceiro institucional se ja existirem
- no Docker, o seed manual recomendado e:

```powershell
docker compose exec api sh -lc "npm run seed"
```

### Cookies e autenticacao

Variaveis:

- `JWT_SECRET`
- `ACCESS_TOKEN_EXPIRES_IN`
- `REFRESH_TOKEN_TTL_DAYS`
- `REFRESH_TOKEN_COOKIE_NAME`
- `REFRESH_TOKEN_COOKIE_SECURE`
- `REFRESH_TOKEN_COOKIE_MAX_AGE_MS`

Regras:

- `JWT_SECRET` deve ser alterado em qualquer ambiente real
- `REFRESH_TOKEN_COOKIE_SECURE=true` so deve ser usado quando a aplicacao estiver em HTTPS
- em ambiente HTTP local, mantenha `false`

### Recuperacao de senha por e-mail

Variaveis:

- `FRONTEND_BASE_URL`
- `MAIL_FROM`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASSWORD`
- `PASSWORD_RESET_TTL_MINUTES`

Regras:

- quando a API roda em Docker, essas variaveis devem ser preenchidas em `.env.docker`
- quando a API roda fora do Docker, essas variaveis devem ser preenchidas em `api/.env`
- `FRONTEND_BASE_URL` deve apontar para a URL real do frontend acessada pelo usuario
- o link enviado por e-mail usa essa URL para abrir a tela publica `/reset-password`
- `MAIL_FROM` define o remetente exibido ao usuario
- `SMTP_*` devem refletir o servidor real de envio de e-mail
- `SMTP_USER` e `SMTP_PASSWORD` devem ser preenchidos juntos, ou deixados ambos em branco
- credenciais reais de SMTP devem existir apenas nos arquivos locais `.env.docker` ou `api/.env`, nunca nos `.example`
- em `NODE_ENV=test`, o projeto usa inbox em memoria e nao depende de SMTP externo
- em homologacao sem SMTP nenhum configurado, a recuperacao publica orienta o usuario a contatar um administrador
- se houver configuracao parcial ou invalida de e-mail, a API responde `503` em vez de cair no fallback silenciosamente

As mesmas variaveis tambem sao usadas para o envio de credenciais iniciais quando um administrador cria um novo usuario.

Regras adicionais:

- o fallback manual de credenciais iniciais e exibido apenas para o administrador autenticado
- a recuperacao publica de senha nao deve expor `resetUrl` quando SMTP nao estiver configurado
- em hosts com interceptacao TLS por antivirus, proxy ou inspecao HTTPS local, o envio SMTP em Docker pode depender de `NODE_EXTRA_CA_CERTS`; isso deve ser tratado conforme a infraestrutura local do host da API

### CORS e frontend em rede

Variaveis:

- `CORS_ALLOWED_ORIGINS`
- `VITE_API_BASE_URL`

Regras:

- `CORS_ALLOWED_ORIGINS` precisa incluir a origem real do frontend quando ela nao for `localhost`
- se o frontend for acessado em `http://192.168.0.50:5173`, essa origem precisa ser permitida
- `VITE_API_BASE_URL` e opcional
- se `VITE_API_BASE_URL` nao estiver definido, o frontend usa automaticamente o mesmo host da pagina atual e porta `3000`

Exemplos:

- pagina em `http://localhost:5173` -> API em `http://localhost:3000`
- pagina em `http://192.168.0.50:5173` -> API em `http://192.168.0.50:3000`

## O que precisa ser alterado obrigatoriamente

### Em `.env.docker`

- `JWT_SECRET`
- `SEED_ADMIN_PASSWORD`

Se a recuperacao de senha por e-mail for usada no ambiente Docker, tambem revise:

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

Se a API rodar fora do Docker com recuperacao de senha por e-mail, tambem revise:

- `FRONTEND_BASE_URL`
- `MAIL_FROM`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASSWORD`

### Em `web/.env`

Nada e obrigatorio por padrao.

So crie esse arquivo se quiser forcar manualmente a URL da API.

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

## Cenarios prontos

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

## Troubleshooting rapido

### O frontend abre, mas nao autentica

Verifique:

- se a API esta respondendo em `http://HOST:3000/health`
- se a origem do frontend esta liberada em `CORS_ALLOWED_ORIGINS`
- se o navegador esta chamando o host correto da API

### O seed falha

Verifique:

- se `SEED_ADMIN_PASSWORD` esta definido
- se o banco esta acessivel
- se as migracoes ja foram aplicadas

### Upload falha no MinIO

Verifique:

- se `MINIO_ENDPOINT` corresponde ao modo de execucao
- se `MINIO_ACCESS_KEY` e `MINIO_SECRET_KEY` batem com o MinIO ativo
- se o bucket esperado e o mesmo definido em `MINIO_BUCKET`

### O SMTP so funciona com o antivirus desabilitado

Verifique:

- se ha inspecao TLS/HTTPS local no host onde a API esta rodando
- se o container da API precisa confiar em uma CA local adicional via `NODE_EXTRA_CA_CERTS`
- se o certificado exportado corresponde ao emissor real da interceptacao
- se o problema desaparece em uma VM Ubuntu limpa ou ambiente sem inspecao TLS

Interpretacao:

- esse cenario costuma ser um problema de infraestrutura local, nao de regra de negocio do sistema
