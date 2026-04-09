# Schema-Alvo Proposto: Aditivos, Ajustes e Landmarks

> Arquivo historico de modelagem-alvo. Consulte o schema Prisma atual e os documentos vivos de dominio antes de usar este material como referencia.

## Objetivo

Este documento traduz a proposta conceitual de refatoração dos aditivos para um desenho técnico orientado ao `Prisma schema`, servindo como base para implementação.

Premissas:

- não há obrigação de preservar os dados mock atuais
- a refatoração pode quebrar retrocompatibilidade
- o repositório documental permanece único no contrato

---

## 1. Direção geral

O modelo-alvo parte destas decisões:

- `Amendment` continua existindo como instrumento formal
- `Amendment` perde `type` e `title`
- `AmendmentAdjustment` vira a fonte de verdade dos efeitos contratuais
- `ContractLandmark` passa a registrar os marcos operacionais
- `Document` continua no contexto do contrato, com referência opcional ao aditivo

---

## 2. Mudanças de enums

## 2.1. Remover

### `AmendmentType`

Motivo:

- o tipo do aditivo deixa de ser necessário
- os efeitos passam a ser descritos apenas pelos ajustes

## 2.2. Substituir

### `AmendmentAdjustType`

O enum atual:

- `START_DATE`
- `END_DATE`
- `CURRENT_VALUE`
- `STATUS`
- `AUTO_RENEWAL`
- `PAYMENT_TERMS`
- `SCOPE_SUMMARY`
- `TERMINATION_DATE`
- `OTHER`

deve ser substituído por um enum mais aderente ao domínio:

```prisma
enum AmendmentAdjustmentType {
  TERM_EXTENSION
  PRICE_ADJUSTMENT
  TERMINATION
  SERVICE_ADDITION
  SERVICE_REMOVAL
  SCOPE_CHANGE
  PAYMENT_TERMS_CHANGE
  AUTO_RENEWAL_CHANGE
  START_DATE_CHANGE
  OTHER
}
```

## 2.3. Criar

### `ContractLandmarkType`

```prisma
enum ContractLandmarkType {
  CONTRACT_CREATED
  TERM_EXTENDED
  PRICE_ADJUSTED
  TERMINATED
  SERVICE_ADDED
  SERVICE_REMOVED
  SCOPE_CHANGED
  PAYMENT_TERMS_CHANGED
  AUTO_RENEWAL_CHANGED
  START_DATE_CHANGED
  OTHER
}
```

---

## 3. Modelo-alvo de `Amendment`

## Situação atual

Hoje:

```prisma
model Amendment {
  id              String
  contractId      String
  amendmentNumber Int
  title           String?
  type            AmendmentType
  effectiveDate   DateTime
  signatureDate   DateTime?
  description     String
  notes           String?
  ...
}
```

## Modelo proposto

```prisma
model Amendment {
  id              String   @id @default(cuid())
  contractId      String
  amendmentNumber Int
  signatureDate   DateTime
  notes           String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  contract    Contract              @relation(fields: [contractId], references: [id], onDelete: Cascade)
  adjustments AmendmentAdjustment[]

  @@unique([contractId, amendmentNumber])
  @@index([contractId])
  @@map("contract_amendments")
}
```

## Justificativas

- `title` sai do modelo
- `type` sai do modelo
- `effectiveDate` deixa de ser universal
  - cada ajuste passa a carregar seus próprios parâmetros
- `description` deixa de ser obrigatória universal
- `signatureDate` passa a ser o dado temporal formal do aditivo

Observação:

- se o negócio quiser manter uma observação livre do instrumento, ela fica em `notes`

---

## 4. Modelo-alvo de `AmendmentAdjustment`

## Situação atual

Hoje:

```prisma
model AmendmentAdjust {
  id            String
  amendmentId   String
  adjustType    AmendmentAdjustType
  previousValue Json?
  newValue      Json?
  notes         String?
  ...
}
```

## Modelo proposto

```prisma
model AmendmentAdjustment {
  id                String                  @id @default(cuid())
  amendmentId       String
  adjustType        AmendmentAdjustmentType
  parameters        Json
  effectSummary     String?
  createdAt         DateTime                @default(now())
  updatedAt         DateTime                @updatedAt

  amendment Amendment @relation(fields: [amendmentId], references: [id], onDelete: Cascade)

  @@index([amendmentId])
  @@index([adjustType])
  @@map("amendment_adjustments")
}
```

## Justificativas

- `parameters` substitui `previousValue/newValue`
- cada tipo de ajuste passa a ter estrutura própria
- `effectSummary` pode guardar um resumo legível do efeito aplicado

### Exemplos de `parameters`

#### `TERM_EXTENSION`

```json
{
  "newEndDate": "2027-12-31T00:00:00.000Z"
}
```

#### `PRICE_ADJUSTMENT`

```json
{
  "indexPercent": 6.5,
  "appliedAt": "2026-08-01T00:00:00.000Z"
}
```

#### `TERMINATION`

```json
{
  "terminationDate": "2026-09-30T00:00:00.000Z",
  "reason": "Rescisão amigável entre as partes"
}
```

#### `SERVICE_ADDITION`

```json
{
  "productIds": ["prod_1", "prod_2"]
}
```

---

## 5. Modelo-alvo de `ContractLandmark`

```prisma
model ContractLandmark {
  id            String               @id @default(cuid())
  contractId    String
  type          ContractLandmarkType
  effectiveDate DateTime
  referenceType ReferenceType
  referenceId   String?
  summary       String
  payload       Json?
  createdAt     DateTime             @default(now())

  contract Contract @relation(fields: [contractId], references: [id], onDelete: Cascade)

  @@index([contractId, effectiveDate])
  @@index([type])
  @@index([referenceType, referenceId])
  @@map("contract_landmarks")
}
```

## Finalidade

`ContractLandmark` será a camada operacional de marcos contratuais:

- linha do tempo material
- leitura rápida de eventos relevantes
- apoio a dashboards
- apoio a relatórios

Não substitui:

- `AuditLog`
- `ContractEvent`
- `Document`
- `Amendment`

---

## 6. Ajustes no modelo `Document`

## Diretriz

O documento continua pertencendo ao contrato.

## Modelo sugerido

O modelo atual já está próximo do ideal:

```prisma
model Document {
  id                   String
  contractId           String?
  amendmentId          String?
  ...
}
```

## Recomendação

Manter:

- `contractId`
- `amendmentId` opcional

Mas mudar a leitura de negócio:

- o documento é do contrato
- `amendmentId` é apenas referência contextual

Se quisermos endurecer isso mais tarde, podemos:

- tornar `contractId` obrigatório
- manter `amendmentId` opcional

## Sugestão de tipos documentais

Pode valer criar uma distinção mais clara de `DocumentType` no futuro, por exemplo:

- `CONTRACT_MAIN`
- `CONTRACT_ATTACHMENT`
- `AMENDMENT_MAIN`
- `AMENDMENT_ATTACHMENT`
- `SUPPORTING_DOCUMENT`
- `OTHER`

Mas isso é refinamento secundário, não requisito da reforma inicial.

---

## 7. Ajustes no modelo `Contract`

O contrato permanece como a entidade operacional consolidada.

Ele continua guardando:

- `startDate`
- `endDate`
- `currentValue`
- `status`
- `autoRenewal`
- `paymentTerms`
- `scopeSummary`
- `terminatedAt`

## Nova relação

Adicionar:

```prisma
landmarks ContractLandmark[]
```

O contrato permanece sendo o retrato operacional corrente.

Os ajustes dos aditivos atualizam o contrato.

Os landmarks preservam a leitura histórica operacional.

---

## 8. Regras de aplicação no backend

## 8.1. `TERM_EXTENSION`

Efeito no contrato:

- atualiza `endDate`

Landmark:

- `TERM_EXTENDED`

## 8.2. `PRICE_ADJUSTMENT`

Decisão pendente:

- atualizar ou não `currentValue`

Recomendação:

- manter o ajuste capaz de atualizar `currentValue`, desde que o formulário peça explicitamente o novo valor ou a fórmula de aplicação

Landmark:

- `PRICE_ADJUSTED`

## 8.3. `TERMINATION`

Efeito no contrato:

- atualiza `terminatedAt`
- atualiza `status` para `RESCINDIDO`
- opcionalmente atualiza `statusReason`

Landmark:

- `TERMINATED`

## 8.4. `SERVICE_ADDITION`

Efeito no contrato:

- cria vínculos em `ContractProduct`

Landmark:

- `SERVICE_ADDED`

## 8.5. `SERVICE_REMOVAL`

Efeito no contrato:

- remove vínculos em `ContractProduct`

Landmark:

- `SERVICE_REMOVED`

## 8.6. `SCOPE_CHANGE`

Efeito no contrato:

- atualiza `scopeSummary`

Landmark:

- `SCOPE_CHANGED`

## 8.7. `PAYMENT_TERMS_CHANGE`

Efeito no contrato:

- atualiza `paymentTerms`

Landmark:

- `PAYMENT_TERMS_CHANGED`

## 8.8. `AUTO_RENEWAL_CHANGE`

Efeito no contrato:

- atualiza `autoRenewal`

Landmark:

- `AUTO_RENEWAL_CHANGED`

## 8.9. `START_DATE_CHANGE`

Efeito no contrato:

- atualiza `startDate`

Landmark:

- `START_DATE_CHANGED`

## 8.10. `OTHER`

Efeito no contrato:

- nenhum estrutural obrigatório

Landmark:

- `OTHER`

---

## 9. Estratégia de migration

Como não há compromisso com os dados mock atuais, a estratégia recomendada é:

1. remover `AmendmentType`
2. recriar `Amendment`
3. substituir `AmendmentAdjust` por `AmendmentAdjustment`
4. criar `ContractLandmark`
5. ajustar `Document` se necessário
6. regenerar client Prisma

Dependendo da conveniência, isso pode ser feito por:

- migration destrutiva limpa
- reset local da base de desenvolvimento

---

## 10. Ordem recomendada de implementação

1. ajustar `schema.prisma`
2. gerar migration
3. atualizar repositories
4. atualizar services de contratos e aditivos
5. criar service de landmarks
6. refazer a UI de aditivos
7. adaptar detalhe de contrato
8. revisar relatórios e dashboard

---

## 11. Critério de pronto

A reforma pode ser considerada pronta quando:

- não existir mais `type` no aditivo
- não existir mais `title` no aditivo
- todo aditivo tiver um ou mais ajustes explícitos
- todo ajuste relevante aplicar efeito real no contrato
- todo efeito relevante gerar landmark
- a documentação formal do aditivo continuar no repositório único do contrato

---

## 12. Síntese

Este schema-alvo faz a transição de um modelo híbrido para um modelo mais coerente:

- `Amendment` = instrumento formal
- `AmendmentAdjustment` = efeito contratual
- `Contract` = estado operacional corrente
- `ContractLandmark` = marcos materiais do contrato
- `Document` = acervo único do contrato
