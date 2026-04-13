# Matriz de Consistencia de Configuracao

Este documento resume quais variaveis precisam permanecer consistentes entre arquivos e servicos, especialmente em instalacoes limpas, mudancas de senha e troubleshooting de ambiente.

Use este material em conjunto com:

- `docs/getting-started/configuration-guide.md`
- `README.md`
- `SETUP-NOVA-MAQUINA.md`

## PostgreSQL

### Senha do Postgres

Deve bater entre:

- `docker-compose.yml`
  `POSTGRES_PASSWORD`
- `.env.docker`
  `DATABASE_URL`
- `api/.env`
  `DATABASE_URL`
- `api/.env.test`
  `DATABASE_URL`

Observacoes:

- `POSTGRES_PASSWORD` define a senha do container
- `DATABASE_URL` define a senha usada pela aplicacao
- se o volume do Postgres ja existir, mudar apenas a variavel no Compose nao altera automaticamente a senha interna do banco

Exemplo pratico:

- se o administrador mudar a senha do Postgres, o mesmo valor precisa aparecer tanto no servico `postgres` quanto em cada `DATABASE_URL` do ambiente correspondente

### Host do Postgres

Depende do modo de execucao:

- Docker: `postgres`
- API fora do Docker: `localhost`

Arquivos afetados:

- `.env.docker`
- `api/.env`
- `api/.env.test`, se aplicavel

## MinIO

### Credenciais

Devem bater entre:

- `docker-compose.yml`
  o servico `minio` usa `MINIO_ROOT_USER`
  o servico `minio` usa `MINIO_ROOT_PASSWORD`
- `.env.docker`
  `MINIO_ROOT_USER`
  `MINIO_ROOT_PASSWORD`
  `MINIO_ACCESS_KEY`
  `MINIO_SECRET_KEY`
- `api/.env`
  `MINIO_ACCESS_KEY`
  `MINIO_SECRET_KEY`

Observacoes:

- a API precisa usar a mesma credencial do MinIO ativo
- esse ponto merece atencao especial se houver troca manual de senha em ambiente ja existente
- `MINIO_ROOT_USER` deve ser igual a `MINIO_ACCESS_KEY`
- `MINIO_ROOT_PASSWORD` deve ser igual a `MINIO_SECRET_KEY`

### Host do MinIO

Depende do modo de execucao:

- Docker: `MINIO_ENDPOINT=minio`
- API fora do Docker: `MINIO_ENDPOINT=localhost`

Arquivos afetados:

- `.env.docker`
- `api/.env`

### Bucket

Deve bater entre:

- `.env.docker`
  `MINIO_BUCKET`
- `api/.env`
  `MINIO_BUCKET`
- inicializacao do ambiente Docker
- expectativa da aplicacao

Valor esperado atual:

- `contracts-documents`

## JWT e autenticacao

### Segredo JWT

Arquivos afetados:

- `.env.docker`
  `JWT_SECRET`
- `api/.env`
  `JWT_SECRET`
- `api/.env.test`
  `JWT_SECRET`, se os testes usarem autenticacao

Observacoes:

- nao precisa ser igual entre ambientes diferentes
- dentro do mesmo ambiente deve permanecer estavel

## SMTP e envio de e-mail

### Parametros SMTP

Arquivos afetados:

- `.env.docker`
- `api/.env`

Variaveis:

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASSWORD`
- `MAIL_FROM`

Regras:

- `SMTP_USER` e `SMTP_PASSWORD` devem ser preenchidos juntos, ou deixados ambos em branco
- `MAIL_FROM` deve existir quando SMTP estiver configurado
- credenciais reais devem existir apenas em arquivos locais, nunca nos `.example`
- essas variaveis sao usadas tanto para recuperacao de senha quanto para envio de credenciais iniciais

### URL do frontend usada nos links

Arquivos afetados:

- `.env.docker`
- `api/.env`

Variavel:

- `FRONTEND_BASE_URL`

Deve refletir a URL real que o usuario abre no navegador.

Exemplos:

- local: `http://localhost:5173`
- rede local: `http://192.168.0.50:5173`
- producao: URL publica real

Observacao:

- essa variavel impacta os links enviados por e-mail, especialmente recuperacao de senha e acesso inicial

## CORS e frontend em rede

### Origens permitidas

Arquivos afetados:

- `.env.docker`
- `api/.env`

Variavel:

- `CORS_ALLOWED_ORIGINS`

Deve incluir a origem real do frontend quando ela nao for `localhost`.

Observacao:

- alem da variavel, existe fallback de rede local privada implementado em `api/src/config/cors.ts`

### URL da API no frontend

Arquivo afetado:

- `web/.env`, se usado

Variavel:

- `VITE_API_BASE_URL`

Observacoes:

- e opcional
- se nao existir, o frontend usa automaticamente o mesmo host da pagina atual e a porta `3000`
- esse comportamento esta em `web/src/services/api.ts`
- se houver definicao manual, ela deve apontar para o host real acessivel pelo navegador, nao para `localhost` quando o acesso acontecer a partir de outra maquina

## Seed inicial

Arquivos afetados:

- `.env.docker`
- `api/.env`, se o seed for rodado fora do Docker

Variaveis:

- `SEED_ADMIN_NAME`
- `SEED_ADMIN_EMAIL`
- `SEED_ADMIN_PASSWORD`
- `DEFAULT_CONTRACTING_PARTNER_NAME`

Regras:

- `SEED_ADMIN_PASSWORD` e obrigatoria para `npm run seed`
- os valores precisam estar coerentes com o ambiente onde o seed sera executado

Observacao:

- se o seed for executado dentro do container, a referencia principal e `.env.docker`
- se o seed for executado com a API fora do Docker, a referencia passa a ser `api/.env`

## Arquivos estruturais que nao exigem replicacao de segredo

Esses arquivos fazem parte da instalacao, mas nao precisam ser alterados quando uma credencial muda:

- `api/Dockerfile`
- `api/.dockerignore`
- `api/prisma.config.ts`
- `api/prisma/schema.prisma`

Observacao:

- o `api/Dockerfile` continua sendo necessario numa instalacao limpa, mas ele nao e um ponto de replicacao de segredo

## Regra pratica

Quando um segredo, host ou endpoint mudar, revise sempre:

1. o servico correspondente em `docker-compose.yml`, se ele define essa credencial
2. `.env.docker`
3. `api/.env`, se houver execucao local fora do Docker
4. `api/.env.test`, se afetar testes
5. `web/.env`, se afetar a URL da API no navegador

## Checklist rapido por tipo de mudanca

### Se mudar a senha do Postgres

Revise:

- `docker-compose.yml`
- `.env.docker`
- `api/.env`
- `api/.env.test`

### Se mudar usuario ou senha do MinIO

Revise:

- `docker-compose.yml`, se a credencial estiver definida ali
- `.env.docker`
- `api/.env`

### Se ativar ou trocar o SMTP

Revise:

- `.env.docker`
- `api/.env`
- `README.md`
- `docs/getting-started/configuration-guide.md`

### Se o frontend passar a ser acessado por outro host

Revise:

- `FRONTEND_BASE_URL`
- `CORS_ALLOWED_ORIGINS`
- `web/.env`, se `VITE_API_BASE_URL` estiver sendo usado manualmente
