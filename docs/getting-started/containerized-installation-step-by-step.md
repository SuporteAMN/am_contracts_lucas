# Instalacao Containerizada Passo a Passo

Este guia foi escrito para quem tem pouca experiencia e precisa colocar o AMContracts em funcionamento com o minimo de risco.

O objetivo deste fluxo e subir:

- PostgreSQL
- MinIO
- API

com Docker Compose, mantendo o frontend fora do Docker.

## Caminho mais simples

Se voce estiver em Windows com PowerShell, use primeiro o script automatizado:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-containerized.ps1
```

Esse script faz automaticamente:

1. valida Docker, Node e npm
2. cria `.env.docker` se ele ainda nao existir
3. gera `JWT_SECRET` se ainda estiver no valor de exemplo
4. gera `SEED_ADMIN_PASSWORD` se ainda estiver no valor de exemplo
5. instala dependencias locais de `api` e `web`
6. sobe o ambiente com `docker compose up --build -d`
7. espera a API responder em `/health`
8. roda o seed inicial
9. mostra as URLs e as credenciais administrativas iniciais

### Parametros opcionais do script

Se quiser reaproveitar o script em manutencao ou reexecucoes:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-containerized.ps1 -SkipDependencyInstall
```

Pula `npm install` em `api` e `web`.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-containerized.ps1 -SkipSeed
```

Pula o seed inicial.

Se o script funcionar, voce pode pular direto para a secao `Como validar`.

## Antes de comecar

Voce precisa ter instalado:

- Docker Desktop
- Node.js
- npm

### Como verificar

Abra o PowerShell na raiz do projeto e rode:

```powershell
docker --version
docker compose version
node --version
npm --version
```

Se algum desses comandos falhar, instale a ferramenta correspondente antes de continuar.

## Instalacao automatizada

Na raiz do projeto, rode:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-containerized.ps1
```

### O que o script nao faz

O script nao:

- configura SMTP real
- abre o frontend sozinho
- sobrescreve um `.env.docker` ja existente

Se o arquivo `.env.docker` ja existir, ele sera preservado.

## Instalacao manual detalhada

Use esta secao se quiser entender cada passo ou se preferir nao usar o script.

### 1. Abrir o projeto na pasta correta

Exemplo:

```powershell
cd F:\dev\projects\javascript\amcontracts
```

### 2. Criar o arquivo `.env.docker`

Se ainda nao existir:

```powershell
Copy-Item .env.docker.example .env.docker
```

### 3. Ajustar os campos obrigatorios do `.env.docker`

Abra o arquivo `.env.docker` e revise pelo menos:

- `JWT_SECRET`
- `SEED_ADMIN_PASSWORD`

Se voce ainda nao tem um servidor SMTP, pode deixar os valores de e-mail apenas como exemplo por enquanto.

### 4. Instalar dependencias locais

Mesmo com a API rodando em Docker, isso ajuda nos scripts, testes e manutencao local:

```powershell
cd api
npm install
cd ..
cd web
npm install
cd ..
```

### 5. Subir os containers

Na raiz do projeto:

```powershell
docker compose up --build -d
```

Esse comando sobe:

- `postgres`
- `minio`
- `minio-init`
- `api`

### 6. Esperar a API responder

Teste:

```powershell
Invoke-WebRequest http://localhost:3000/health
```

Se estiver tudo certo, a API responde `200 OK`.

### 7. Rodar o seed inicial

Esse passo e necessario para criar o admin inicial:

```powershell
docker compose exec api sh -lc "npm run seed"
```

### 8. Subir o frontend fora do Docker

Em outro terminal:

```powershell
cd web
npm run dev
```

O frontend abre em:

- `http://localhost:5173`

## Como validar

Depois da instalacao, confira:

### API

- `http://localhost:3000/health`

### MinIO Console

- `http://localhost:9001`

### Frontend

- `http://localhost:5173`

### Credenciais iniciais

Use os valores definidos em `.env.docker`:

- `SEED_ADMIN_EMAIL`
- `SEED_ADMIN_PASSWORD`

## Como testar pela rede local

Se outra maquina for acessar o sistema:

1. suba o frontend assim:

```powershell
cd web
npm run dev -- --host 0.0.0.0 --port 5173
```

2. abra no navegador cliente:

- `http://IP_DA_MAQUINA:5173`

3. garanta que:

- a porta `3000` esteja liberada
- a porta `5173` esteja liberada

O sistema ja tem:

- CORS preparado para `localhost`, `127.0.0.1` e rede local privada na porta `5173`
- fallback automatico do frontend para usar o mesmo host da pagina atual com porta `3000`

## Problemas comuns

### Docker nao sobe

Verifique:

- se o Docker Desktop esta aberto
- se `docker compose version` funciona

### A API nao responde

Rode:

```powershell
docker compose logs api --tail=100
```

### O seed falha

Confira:

- se `SEED_ADMIN_PASSWORD` foi preenchida
- se a API ja subiu
- se o Postgres esta saudavel

### O frontend abre mas nao autentica

Confira:

- se a API responde em `http://localhost:3000/health`
- se o frontend esta no host correto
- se o firewall nao esta bloqueando `3000` ou `5173`

### Recuperacao de senha por e-mail nao funciona

Isso so funciona com SMTP configurado.

Sem SMTP:

- a recuperacao publica orienta o usuario a contatar um administrador
- a criacao administrativa de usuario mostra fallback manual para entrega da senha temporaria

## Arquivos de apoio

Se precisar aprofundar:

- `README.md`
- `SETUP-NOVA-MAQUINA.md`
- `docs/getting-started/configuration-guide.md`
- `docs/getting-started/configuration-consistency-matrix.md`
