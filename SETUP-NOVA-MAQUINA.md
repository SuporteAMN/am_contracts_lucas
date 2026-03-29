# Setup em Nova Máquina

Checklist para subir o projeto em uma máquina nova sem desalinhar banco, migrations e seed.

## 1. Clonar o repositório

```powershell
cd F:\dev\projects\javascript
git clone git@github.com:AdrianoLMedeiros/am_contracts.git
cd F:\dev\projects\javascript\amcontracts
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

- `am_contracts_db`
- `am_contracts_minio`

## 5. Revisar o arquivo de ambiente da API

Abra [api/.env](/F:/dev/projects/javascript/amcontracts/api/.env) e confirme que o banco aponta para a própria máquina:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/am_contracts_db?schema=public"
```

Confirme também que este valor está correto:

```env
AUTH_RATE_LIMIT_MAX_REQUESTS=10
```

Antes de rodar os testes da API, crie também o arquivo local de testes:

```powershell
Copy-Item api\\.env.test.example api\\.env.test
```

## 6. Instalar dependências da API

```powershell
cd F:\dev\projects\javascript\amcontracts\api
npm install
```

## 7. Executar o bootstrap local da API

```powershell
npm run bootstrap
```

Esse comando único:

- gera o client Prisma
- recria o schema do banco local conforme o `schema.prisma` atual
- remove os dados existentes da base local
- executa o seed

Os testes automatizados da API usam um banco separado, definido em `api/.env.test`.
Sem esse arquivo, o runner agora falha de forma explícita para evitar reset acidental da base local de homologação.

O seed garante:

- usuário admin inicial, se ainda não existir
- parceiro institucional `Associação Abrigo do Marinheiro - AMN`, se ainda não existir

Importante:

- esse fluxo é indicado para desenvolvimento e homologação local
- o comando é destrutivo para o banco local
- não use esse bootstrap em produção

## 8. Validar o MinIO local

- API S3: `http://localhost:9000`
- Console: `http://localhost:9001`

Bucket esperado:

- `contracts-documents`

## 9. Subir a API

```powershell
npm run dev
```

## 10. Instalar dependências do frontend

Em outro terminal:

```powershell
cd F:\dev\projects\javascript\amcontracts\web
npm install
```

## 11. Subir o frontend

```powershell
npm run dev
```

## 12. Validar URLs locais

- API: `http://localhost:3000`
- frontend: `http://localhost:5173`
- MinIO API: `http://localhost:9000`
- MinIO Console: `http://localhost:9001`

## 13. Testar login

Use o usuário de seed, caso ele tenha sido criado:

- e-mail: o valor configurado em `SEED_ADMIN_EMAIL`
- senha: o valor configurado em `SEED_ADMIN_PASSWORD` no seu `api/.env`

Evite manter senha administrativa previsível ou reutilizada entre ambientes.

## Diagnóstico rápido

Se a API falhar por banco:

```powershell
cd F:\dev\projects\javascript\amcontracts\api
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
- para ambiente local, prefira `npm run bootstrap` em vez de rodar generate, sync e seed separadamente
