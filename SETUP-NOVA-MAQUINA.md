# Setup em Nova Maquina

Checklist rapido para subir o projeto em uma maquina nova com a configuracao atual.

Antes de editar arquivos de ambiente, consulte tambem:

- `memory.md`
- `docs/decisions.md`
- `docs/getting-started/configuration-guide.md`
- `docs/getting-started/configuration-consistency-matrix.md`
- `docs/getting-started/mail-server-config.md`
- `docs/getting-started/containerized-installation-step-by-step.md`

Se quiser automatizar quase todo o processo em Windows PowerShell, use:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-containerized.ps1
```

## 1. Clonar o repositorio

```powershell
cd F:\dev\projects\javascript
git clone git@github.com:AdMirabilis-Software/am_contracts.git
cd F:\dev\projects\javascript\amcontracts
```

## 2. Garantir Docker Desktop ativo

Confirme que o Docker Desktop esta iniciado antes de continuar.

## 3. Instalar dependencias locais

Instale as dependencias do backend e do frontend antes de seguir.

```powershell
cd F:\dev\projects\javascript\amcontracts\api
npm install
cd F:\dev\projects\javascript\amcontracts\web
npm install
cd F:\dev\projects\javascript\amcontracts
```

Observacao:

- o backend em Docker instala dependencias no proprio build, mas esse passo local continua necessario para testes, scripts e execucao da API fora do container

## 4. Criar o arquivo de ambiente Docker local

```powershell
Copy-Item .env.docker.example .env.docker
```

Revise ao menos:

- `JWT_SECRET`
- `SEED_ADMIN_PASSWORD`

## 5. Subir a infraestrutura e a API

Na raiz do projeto:

```powershell
docker compose up --build -d
```

Servicos esperados:

- `postgres`
- `minio`
- `minio-init`
- `api`

## 6. Validar endpoints principais

- API: `http://localhost:3000`
- Health: `http://localhost:3000/health`
- MinIO API: `http://localhost:9000`
- MinIO Console: `http://localhost:9001`

## 7. Popular a base manualmente quando necessario

O ambiente Docker nao executa seed automaticamente.

Para criar o admin inicial e o parceiro institucional:

```powershell
docker compose exec api sh -lc "npm run seed"
```

Credenciais esperadas:

- e-mail: valor de `SEED_ADMIN_EMAIL` no `.env.docker`
- senha: valor de `SEED_ADMIN_PASSWORD` no `.env.docker`

Se quiser resetar toda a base e repopular:

```powershell
docker compose exec api sh -lc "npm run bootstrap"
```

Importante:

- esse comando e destrutivo para os dados do banco

## 8. Subir o frontend fora do Docker

Em outro terminal:

```powershell
cd F:\dev\projects\javascript\amcontracts\web
npm run dev
```

URL esperada:

- frontend: `http://localhost:5173`

Se quiser testar a partir de outra maquina na rede local:

```powershell
cd F:\dev\projects\javascript\amcontracts\web
npm run dev -- --host 0.0.0.0 --port 5173
```

Use no navegador cliente:

- frontend: `http://IP_DA_MAQUINA:5173`
- API: `http://IP_DA_MAQUINA:3000`

Observacoes:

- o backend ja aceita origens de rede local privada na porta `5173`
- esse comportamento esta implementado em `api/src/config/cors.ts`
- o frontend usa automaticamente o mesmo host da pagina atual para montar a URL da API, em `web/src/services/api.ts`
- se nao funcionar, revise o firewall da maquina hospedeira para as portas `3000` e `5173`

## 9. Rodar a API fora do Docker, se necessario

Se quiser trabalhar com a API localmente fora do container:

```powershell
cd F:\dev\projects\javascript\amcontracts\api
Copy-Item .env.example .env
npm run bootstrap
npm run dev
```

Nesse caso:

- a infraestrutura continua em Docker
- a API usa `api/.env`
- o banco continua acessivel em `localhost:5432`

## 10. Ambiente de testes da API

Antes de rodar testes:

```powershell
Copy-Item api\.env.test.example api\.env.test
cd api
npm test
```

Os testes usam banco isolado e nao devem tocar a base local de homologacao.

## Diagnostico rapido

Se a API falhar:

```powershell
docker compose logs api --tail=100
```

Se quiser verificar migracoes:

```powershell
docker compose exec api sh -lc "npx prisma migrate status"
```

Se o frontend nao abrir:

- confirme se `npm run dev` esta rodando na pasta `web`
- confirme se a porta `5173` esta livre

## Observacoes finais

- cada maquina cria sua propria instancia local do banco e do MinIO
- o frontend permanece fora do Docker por definicao
- `.env.docker` e local e nao deve ser commitado
- para retomar contexto de trabalho e acordos do time, revise `memory.md` e `docs/decisions.md`
