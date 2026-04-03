# AdMirabilis Contracts

Sistema interno de gestão contratual, com foco em governança, rastreabilidade, aditivos estruturados, documentos em object storage e operação administrativa real.

## Visão geral

O projeto está organizado como um monorepo com:

- backend em Node.js, Express, TypeScript e Prisma
- frontend em Vue 3, Vite, Pinia e Vue Router
- PostgreSQL para dados transacionais e estruturados
- MinIO para armazenamento binário de documentos
- documentação arquitetural e planejamento no próprio repositório

O sistema já cobre:

- autenticação e autorização por perfil
- usuários
- parceiros com CNPJ e validação local
- serviços
- certames
- contratos principais e vinculados
- partes e serviços do contrato
- aditivos com efeitos estruturados
- histórico contratual por eventos
- documentos contratuais e de aditivos
- auditoria administrativa
- relatórios operacionais

## Estado atual

### Backend já implementado

- autenticação com JWT
- refresh token com rotação
- troca obrigatória e periódica de senha
- invalidação de tokens antigos após troca ou reset de senha
- rate limit em autenticação e em artefatos sensíveis
- gestão de usuários
- parceiros com CNPJ, unicidade e validação local
- serviços
- certames com ciclo de vida controlado
- contratos principais e vinculados
- partes do contrato
- serviços vinculados ao contrato
- aditivos estruturados com `Amendment`, `AmendmentAdjust` e `ContractEvent`
- documentos com metadados no PostgreSQL e binários no MinIO
- abertura autenticada de documentos
- auditoria administrativa
- headers de hardening e tratamento de erro mais defensivo
- testes automatizados para fluxos centrais

### Frontend já implementado

- login funcional
- fluxo de troca obrigatória de senha
- shell autenticado
- cópia controlada da senha temporária gerada no cadastro de usuário
- dashboard operacional refinado
- usuários
- parceiros com suporte a CNPJ
- serviços
- certames
- contratos
- detalhe do contrato com partes, serviços, aditivos e documentos
- auditoria para `ADMIN`
- ordenação nas tabelas principais
- exportação CSV das listas visíveis
- exportação Excel formatada de contratos vigentes
- quick create contextual de certame, parceiro e serviço
- cards de cadastro recolhidos por padrão nos módulos operacionais
- limpeza rápida de filtros
- paginação local da auditoria
- refinamento da tela de login

### Ainda em evolução

- consolidacao final do revamp contratual de aditivos e landmarks
- preparacao de uso dirigido na Gerencia de Contratos
- consolidacao do pacote operacional de implantacao local
- drill-down adicional no dashboard
- exportações dedicadas no backend para outros módulos críticos
- revamp de UI/UX da auditoria com filtros mais eficientes e detalhe sob demanda
- categorização de logs por módulo com carga progressiva sob demanda
- otimização de acesso ao banco e de carga de dados nas listagens mais pesadas
- segregação por domínio ou setor
- observabilidade e logging centralizado
- integrações externas
- decomposição do número do contrato em sequencial e ano
- eliminação dos warnings de depreciação ainda visíveis na suíte da API

## Modelo contratual adotado

O contrato não é tratado como entidade versionada.

O domínio atual segue esta lógica:

- `Contract` é a entidade principal
- alterações formais ocorrem por `Amendment`
- efeitos estruturados do aditivo são representados por `AmendmentAdjustment`
- leitura operacional do histórico passa por `ContractLandmark`
- rastreabilidade histórica ocorre por `ContractEvent`
- `Document` permanece no repositório único do contrato, com referência eventual ao aditivo

Essa decisão preserva a semântica jurídica do contrato original e evita um modelo simplista de editar contrato diretamente.

Documentação relacionada:

- `docs/contract-domain-model.md`
- `docs/system-architecture.md`
- `docs/architecture-as-is-to-be.md`

## Estratégia documental

O sistema não armazena PDFs no PostgreSQL.

Responsabilidades:

- PostgreSQL:
  - metadados do documento
  - vínculo com contrato ou aditivo
  - status
  - histórico de substituição
  - uploader
  - referência de storage
- MinIO:
  - conteúdo binário

O upload atual:

1. recebe multipart no backend
2. valida MIME type, tamanho e assinatura básica de PDF
3. calcula checksum
4. envia o binário para o MinIO
5. persiste os metadados no PostgreSQL
6. compensa removendo o objeto do storage se a persistência falhar

O download atual é feito por stream autenticado via backend.

Documentação relacionada:

- `docs/document-storage-architecture.md`

## Relatório operacional de vigências

O sistema gera uma planilha Excel sob demanda para apoio à reunião mensal de acompanhamento contratual.

Essa exportação:

- considera contratos principais ativos ou suspensos
- ordena por vencimento mais próximo
- destaca criticidade por faixa de prazo
- inclui número, título, contratado, vencimento e dias restantes
- não persiste arquivo em banco

## Diretriz técnica para exportações e replicação

Para esta implantação e para futuras instâncias da mesma atividade, o projeto deve seguir a seguinte convenção:

- relatórios institucionais, artefatos operacionais recorrentes e arquivos formatados reutilizáveis devem ser gerados preferencialmente no backend
- exportações oportunísticas de tela, voltadas apenas à conveniência imediata do usuário, podem existir no frontend como exceção controlada
- quando um artefato tiver valor de governança, padronização institucional, circulação em reuniões ou reutilização por terceiros, ele deve migrar para endpoint dedicado no backend

Aplicação prática atual:

- `Contratos`: permanece como referência de relatório operacional gerado no backend
- `Parceiros`, `Serviços`, `Certames` e `Auditoria`: podem manter exportações de conveniência no frontend durante homologação, mas a diretriz arquitetural para consolidação e replicação é migrar esses artefatos para o backend

Essa regra reduz heterogeneidade entre módulos, facilita implantação em outras unidades da mesma atividade e prepara a base para auditoria, segurança, padronização visual e melhor controle de performance.

## Segurança já incorporada

Nesta baseline, o projeto já conta com:

- autenticação com JWT
- refresh token com rotação
- invalidação de access token após troca de senha
- verificação de usuário ativo no middleware
- controle por role no backend e no frontend
- obrigatoriedade de troca de senha em primeiro acesso ou senha expirada
- rate limit para autenticação
- rate limit para downloads e relatórios
- validação defensiva de upload PDF
- sanitização de filename em `Content-Disposition`
- `helmet` no backend
- CORS com whitelist configurável
- deleção lógica de usuário, preservando auditoria
- logout automático no frontend após 30 minutos de inatividade

## Stack

### Backend

- Node.js
- TypeScript
- Express
- Prisma
- PostgreSQL
- Zod
- JWT

### Frontend

- Vue 3
- Vite
- Pinia
- Vue Router

### Infra local

- Docker Compose
- PostgreSQL
- MinIO

## Como rodar

### Infraestrutura

```bash
docker compose up -d
```

Observação:

- o `docker-compose.yml` lê as credenciais do MinIO a partir do `.env` na raiz do repositório
- não há mais fallback para credenciais padrão fracas no compose

### API

```bash
cd api
npm install
npm run bootstrap
npm run dev
```

Checklist de subida local da API:

- suba a infraestrutura antes com `docker compose up -d`
- inicie a API e aguarde a mensagem `Server running on port 3000`
- confirme saÃºde em `http://localhost:3000/health`
- se o login falhar sem resposta clara, reinicie primeiro o processo `npm run dev` da API antes de investigar banco ou credenciais

O comando `npm run bootstrap`:

- gera o client Prisma
- recria o schema do banco local a partir do estado atual do `schema.prisma`
- apaga dados existentes da base local
- executa o seed

Use esse comando quando quiser preparar uma base local limpa e coerente com o código atual.

Importante:

- ele é apropriado para desenvolvimento e homologação local
- ele é destrutivo para os dados do banco local
- ele não deve ser usado em ambiente produtivo

### Testes da API

```bash
cd api
npm test
```

O comando `npm test` agora usa uma base isolada de testes:

- carrega variáveis de `api/.env.test`
- garante a existência do banco `am_contracts_test`
- recria o schema de teste antes da suíte
- nunca deve tocar o banco local de homologação configurado em `api/.env`

Para preparar outro ambiente de testes local, use `api/.env.test.example` como referência.

### Frontend

```bash
cd web
npm install
npm run dev
```

Checklist de subida local do frontend:

- suba a API antes do frontend quando for validar autenticaÃ§Ã£o
- abra `http://localhost:5173`
- se houver comportamento estranho de sessÃ£o, faÃ§a um hard reload apÃ³s reiniciar a API

## Variáveis de ambiente

Exemplo principal da API:

```env
DATABASE_URL=
JWT_SECRET=
ACCESS_TOKEN_EXPIRES_IN=1h
REFRESH_TOKEN_TTL_DAYS=30
PASSWORD_MAX_AGE_DAYS=90
AUTH_RATE_LIMIT_WINDOW_MS=60000
AUTH_RATE_LIMIT_MAX_REQUESTS=10
ARTIFACT_RATE_LIMIT_WINDOW_MS=60000
ARTIFACT_RATE_LIMIT_MAX_REQUESTS=30
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
REFRESH_TOKEN_COOKIE_NAME=amcontracts_refresh
REFRESH_TOKEN_COOKIE_SECURE=false
REFRESH_TOKEN_COOKIE_MAX_AGE_MS=2592000000
DOCUMENT_STORAGE_PROVIDER=MINIO
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=change-this-minio-access-key
MINIO_SECRET_KEY=change-this-minio-secret-key
MINIO_BUCKET=contracts-documents
MAX_UPLOAD_SIZE=10485760
ALLOWED_DOCUMENT_MIME_TYPES=application/pdf
```

Use:

- `.env.example` para a infraestrutura local com Docker Compose
- `api/.env.example` para a API
- `web/.env.example` para o frontend
- `SETUP-NOVA-MAQUINA.md` para bootstrap de ambiente local

Observação de sessão:

- o refresh token agora é entregue por cookie `HttpOnly` da API
- o frontend não persiste mais `accessToken` em storage do navegador
- a reidratação de sessão ocorre por chamada controlada de refresh ao inicializar a aplicação

## Documentação principal

- `docs/system-architecture.md`
- `docs/system-architecture-diagram.md`
- `docs/architecture-as-is-to-be.md`
- `docs/contract-domain-model.md`
- `docs/document-storage-architecture.md`
- `docs/frontend-ux-review.md`
- `docs/current-sprint.md`
- `CHANGELOG.md`
- `SETUP-NOVA-MAQUINA.md`

## Próximos passos recomendados

- consolidar checklist final de implantação dirigida
- preparar o ambiente de operação local controlada
- estruturar coleta de bugs, sugestões e feedback de usuários
- expandir o endurecimento de segurança conforme exposição real
- evoluir exportações e relatórios institucionais
- tratar warnings de depreciação observados na suíte automatizada da API
- revisar dependências depreciadas do backend identificadas no `npm install`, sem antecipar essa frente antes da validação local
- retomar backlog estrutural por risco, esforço e dependências

## Status

Projeto em desenvolvimento ativo.

O sistema já está em patamar de produto implementável e segue em consolidação após a baseline `v0.4.0`, com foco atual em homologação controlada e evolução incremental do domínio.
O ciclo de homologação funcional inicial foi concluído, e a próxima fase passa a ser implantação local dirigida, coleta estruturada de feedback e estabilização operacional.

Validação mais recente desta baseline:

- branch `main` sincronizada com `origin/main`
- build da API concluído com sucesso em `2026-03-30`
- suíte da API concluída com `5/5` testes passando em `am_contracts_test`
- build do frontend concluído com sucesso em `2026-03-30`
- permanecem warnings de depreciação na suíte da API, sem falha funcional no momento
