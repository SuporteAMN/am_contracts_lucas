# Setup em Nova Máquina

Checklist para subir o projeto em uma máquina nova sem desalinhar banco, migrations e seed.

## 1. Clonar o repositório

```powershell
cd F:\dev\projects\javascript
git clone https://github.com/AdrianoLMedeiros/codex-contracts-manager.git
cd F:\dev\projects\javascript\codex-contracts-manager
```

## 2. Garantir que o Docker Desktop esteja rodando

Antes de seguir, confirme que o Docker Desktop está iniciado.

## 3. Subir a infraestrutura local

Na raiz do projeto:

```powershell
docker compose up -d
```

## 4. Confirmar que o banco está ativo

```powershell
docker ps
```

O container esperado é:

- `codex_contracts_manager_db`
- `codex_contracts_manager_minio`

## 5. Revisar o arquivo de ambiente da API

Abra [api/.env](/F:/dev/projects/javascript/codex-contracts-manager/api/.env) e confirme que o banco aponta para a própria máquina:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/codex_contracts_manager?schema=public"
```

Confirme também que este valor está correto:

```env
AUTH_RATE_LIMIT_MAX_REQUESTS=10
```

## 6. Instalar dependências da API

```powershell
cd F:\dev\projects\javascript\codex-contracts-manager\api
npm install
```

## 7. Gerar o client Prisma

```powershell
npx.cmd prisma generate
```

## 8. Aplicar as migrations

Opção recomendada para desenvolvimento local:

```powershell
npm.cmd exec prisma migrate dev
```

Opção alternativa para ambiente mais controlado:

```powershell
npm.cmd exec prisma migrate deploy
```

## 9. Rodar o seed

```powershell
npm.cmd exec prisma db seed
```

O seed garante:

- usuário admin inicial, se ainda não existir
- parceiro institucional `Associação Abrigo do Marinheiro - AMN`, se ainda não existir

## 10. Validar o MinIO local

- API S3: `http://localhost:9000`
- Console: `http://localhost:9001`

Bucket esperado:

- `contracts-documents`

## 11. Subir a API

```powershell
npm run dev
```

## 12. Instalar dependências do frontend

Em outro terminal:

```powershell
cd F:\dev\projects\javascript\codex-contracts-manager\web
npm install
```

## 13. Subir o frontend

```powershell
npm run dev
```

## 14. Validar URLs locais

- API: `http://localhost:3000`
- frontend: `http://localhost:5173`
- MinIO API: `http://localhost:9000`
- MinIO Console: `http://localhost:9001`

## 15. Testar login

Use o usuário de seed, caso ele tenha sido criado:

- e-mail: o valor configurado em `SEED_ADMIN_EMAIL`
- senha: o valor configurado em `SEED_ADMIN_PASSWORD` no seu `api/.env`

Evite manter senha administrativa previsível ou reutilizada entre ambientes.

## Diagnóstico rápido

Se a API falhar por banco:

```powershell
cd F:\dev\projects\javascript\codex-contracts-manager\api
npm.cmd exec prisma migrate status
```

Se aparecer erro de conexão:

- confirme se o Docker está rodando
- confirme se o container do PostgreSQL está ativo
- confirme se o `DATABASE_URL` aponta para `localhost:5432`

## Observações importantes

- cada máquina cria sua própria instância local do PostgreSQL ao subir `docker compose`
- usar a mesma porta `5432` em máquinas diferentes não gera conflito
- não assuma que duas máquinas estão compartilhando o mesmo banco só porque usam o mesmo projeto
- sempre rode migrations antes do seed
