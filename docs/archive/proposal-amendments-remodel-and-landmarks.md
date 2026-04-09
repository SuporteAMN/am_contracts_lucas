# Proposta Técnica: Reformulação de Aditivos e Landmarks Contratuais

> Arquivo historico de proposta. As decisoes efetivamente adotadas devem ser verificadas nos documentos vivos de arquitetura e dominio.

## 1. Objetivo

Este documento propõe a reformulação estrutural do módulo de aditivos, partindo da seguinte premissa:

- o sistema **ainda não está em produção**
- os dados atuais são **mock de homologação**
- portanto, a refatoração pode ser feita com **ruptura controlada**, sem compromisso com retrocompatibilidade de dados

O objetivo da mudança é fazer com que:

- o aditivo deixe de ser um registro ambíguo
- os efeitos contratuais passem a ser modelados de forma explícita
- a operação real do contrato seja derivada de alterações concretas
- o histórico formal continue preservado
- o contrato passe a ter uma camada de `LANDMARKS` para registrar marcos contratuais relevantes
- os PDFs continuem em um **repositório documental único do contrato**

---

## 2. Diagnóstico do modelo atual

Hoje o módulo de aditivos sofre de uma duplicidade semântica:

- o aditivo possui um `type`
- o aditivo também possui uma lista de `adjusts`

Na prática:

- os efeitos reais no contrato vêm dos `adjusts`
- o `type` do aditivo funciona mais como rótulo
- a UI induz o usuário a pensar mais no `type` do que nos efeitos concretos

Isso gera:

- confusão conceitual
- UX pouco orientada à alteração real do contrato
- regra de negócio espalhada entre duas camadas

---

## 3. Princípio de modelagem proposto

### 3.1. Novo entendimento de aditivo

O aditivo passa a ser entendido como:

- um instrumento formal de alteração contratual
- composto por um ou mais **ajustes estruturados**
- cada ajuste produzindo efeitos concretos no contrato

### 3.2. Consequência direta

No modelo-alvo:

- `Amendment` deixa de ter `type`
- `Amendment` deixa de ter `title`
- o centro do modelo passa a ser o conjunto de `Adjustments`
- os documentos continuam pertencendo ao contrato, e não ao aditivo

### 3.3. Estrutura mínima do novo aditivo

O aditivo passaria a ter:

- `id`
- `contractId`
- `amendmentNumber`
- `signatureDate`
- `notes`
- `createdAt`
- `updatedAt`

E os ajustes:

- `id`
- `amendmentId`
- `adjustType`
- `parameters`
- `appliedEffectSummary`
- `createdAt`
- `updatedAt`

### 3.4. Repositório documental único do contrato

Os PDFs dos aditivos **não** devem ser tratados como um acervo “dentro do aditivo”.

Diretriz proposta:

- todo documento pertence ao contrato
- o contrato mantém o repositório documental único
- documentos podem ter metadados de referência ao aditivo que os motivou
- mas não devem formar um sub-repositório independente no aditivo

Leitura operacional:

- o aditivo é o instrumento formal
- o PDF é um documento do contrato
- o documento pode ser classificado como “documento de aditivo”
- e, opcionalmente, referenciar qual aditivo o originou

---

## 4. Modelo-alvo proposto

## 4.1. Entidade `Amendment`

### Campos

- `id`
- `contractId`
- `amendmentNumber`
- `signatureDate`
- `notes`
- `createdAt`
- `updatedAt`

### Observações

- `signatureDate` representa a assinatura formal do aditivo
- não haverá mais `type`
- não haverá mais `title`
- a descrição dos efeitos ficará a cargo dos ajustes
- o aditivo não será o “dono” do PDF; o documento ficará no repositório único do contrato

## 4.2. Entidade `AmendmentAdjustment`

### Conceito

Cada ajuste representa uma alteração contratual concreta.

### Campos propostos

- `id`
- `amendmentId`
- `adjustType`
- `parametersJson`
- `createdAt`
- `updatedAt`

### Observação

Em vez de manter `previousValue` e `newValue` como estrutura universal, o modelo pode migrar para:

- `parametersJson`

Isso dá mais flexibilidade para cada ajuste ter sua própria forma.

Se quisermos mais rigidez futura, podemos evoluir depois para tabelas especializadas ou validações por tipo.

---

## 5. Tipos de ajustes sugeridos

Os ajustes deixam de ser genéricos demais e passam a refletir operações reais do domínio.

### 5.1. Alteração de prazo

`TERM_EXTENSION`

Parâmetros:

- `newEndDate`

Efeito:

- altera a data final operacional do contrato
- gera landmark de renovação/alteração de prazo

### 5.2. Reajuste financeiro

`PRICE_ADJUSTMENT`

Parâmetros:

- `indexPercent`
- `appliedAt`
- `notes` opcional

Efeito:

- registra reajuste como evento/landmark
- atualiza, se desejado, o valor atual do contrato

Observação:

- se o produto quiser manter apenas histórico financeiro, o efeito no contrato pode ser opcional
- isso precisa ser decidido explicitamente

### 5.3. Rescisão

`TERMINATION`

Parâmetros:

- `terminationDate`
- `reason`

Efeito:

- define encerramento do contrato
- atualiza status para `RESCINDIDO`
- registra landmark de rescisão

### 5.4. Acréscimo de serviços

`SERVICE_ADDITION`

Parâmetros:

- `productIds`
- `notes`

Efeito:

- vincula serviços adicionais ao contrato
- registra landmark correspondente

### 5.5. Remoção de serviços

`SERVICE_REMOVAL`

Parâmetros:

- `productIds`
- `notes`

Efeito:

- desvincula serviços do contrato
- registra landmark correspondente

### 5.6. Alteração de escopo

`SCOPE_CHANGE`

Parâmetros:

- `newScopeSummary`

Efeito:

- atualiza o resumo de escopo do contrato
- gera landmark de alteração de escopo

### 5.7. Alteração de condições financeiras

`PAYMENT_TERMS_CHANGE`

Parâmetros:

- `newPaymentTerms`

Efeito:

- atualiza as condições de pagamento do contrato
- registra landmark correspondente

### 5.8. Renovação automática

`AUTO_RENEWAL_CHANGE`

Parâmetros:

- `enabled`

Efeito:

- altera a flag de renovação automática
- registra landmark

### 5.9. Alteração de início

`START_DATE_CHANGE`

Parâmetros:

- `newStartDate`

Efeito:

- altera a data inicial do contrato

### 5.10. Ajuste livre complementar

`OTHER`

Parâmetros:

- `description`

Efeito:

- gera registro histórico complementar
- não deveria ser usado para efeitos centrais do contrato

---

## 6. Proposta de `LANDMARKS`

## 6.1. Conceito

`Landmarks` devem ser uma camada operacional de marcos contratuais relevantes.

Eles não substituem:

- auditoria
- documento formal
- aditivo

Eles complementam a operação com leitura clara da história material do contrato.

## 6.2. Entidade sugerida

`ContractLandmark`

### Campos sugeridos

- `id`
- `contractId`
- `type`
- `effectiveDate`
- `referenceType`
- `referenceId`
- `summary`
- `payloadJson`
- `createdAt`

## 6.3. Tipos de landmarks sugeridos

- `CONTRACT_CREATED`
- `TERM_EXTENDED`
- `PRICE_ADJUSTED`
- `TERMINATED`
- `SERVICE_ADDED`
- `SERVICE_REMOVED`
- `SCOPE_CHANGED`
- `PAYMENT_TERMS_CHANGED`
- `AUTO_RENEWAL_CHANGED`
- `START_DATE_CHANGED`

## 6.4. Função operacional

Os landmarks serviriam para:

- compor a linha do tempo contratual
- alimentar relatórios e dashboards
- identificar rapidamente o último marco de vigência
- diferenciar histórico formal de leitura operacional

---

## 7. Regras de aplicação dos ajustes

## 7.1. Regra principal

Todo ajuste relevante deve gerar:

1. persistência do ajuste
2. efeito prático no contrato
3. landmark correspondente
4. evento contratual correspondente
5. auditoria da operação

## 7.4. Regra documental do aditivo

Todo aditivo formal deve poder ser associado a um PDF, mas esse PDF pertence ao contrato.

Regra proposta:

- o documento é armazenado no acervo documental do contrato
- o documento recebe tipo documental adequado
- o documento pode carregar referência ao `amendmentId`
- essa referência serve para rastreabilidade, não para criar um repositório separado

Consequência:

- a aba de documentos do contrato permanece como repositório único
- a aba de aditivos pode exibir links filtrados para documentos relacionados ao aditivo
- a persistência documental continua centralizada no contrato

## 7.2. Fonte da verdade operacional

No modelo-alvo, a operação do contrato deixa de depender de “interpretação do tipo do aditivo”.

A fonte da verdade passa a ser:

- o conjunto de ajustes aplicados

## 7.3. Prazo contratual

Para o monitoramento de prazo, a regra proposta é:

- a vigência operacional é o `contract.endDate` já atualizado pelos ajustes aplicados

Ou seja:

- o dashboard e os alertas não precisam “varrer aditivos” para interpretar vigência
- eles podem usar o contrato já atualizado

O histórico permanece visível por:

- aditivo
- ajuste
- landmark

## 7.4. Imutabilidade recomendada

Depois de aplicado, o aditivo deveria tender a uma política mais rígida:

- ou não pode mais ser editado
- ou só pode ter metadados/documentos ajustados

Minha recomendação:

- o conteúdo estrutural dos ajustes não deve ser editável livremente após aplicação

---

## 8. Estratégia de implementação

Como não há compromisso com dados reais, a melhor estratégia é uma **ruptura limpa e curta**.

## Etapa 1. Fechamento de modelagem

Entregas:

- definição final dos tipos de ajuste
- definição final dos parâmetros por tipo
- definição do papel dos landmarks
- definição da política de imutabilidade

Resultado esperado:

- modelo de domínio fechado antes da migration

## Etapa 2. Reforma do schema Prisma

Mudanças propostas:

- remover `Amendment.type`
- remover `Amendment.title`
- revisar `Amendment.description`
  - opcionalmente removê-la
  - ou convertê-la em `notes`
- reformular `AmendmentAdjust`
  - sair de `previousValue/newValue`
  - entrar `parametersJson`
- criar `ContractLandmark`
- revisar `Document`
  - manter o documento no contexto do contrato
  - permitir referência opcional ao `amendmentId` apenas para rastreabilidade
- revisar `ContractEventType` para alinhar ao novo modelo

Como a base é mock:

- pode ser aceitável resetar migrations locais
- ou criar uma migration destrutiva limpa

## Etapa 3. Backend de aplicação

Entregas:

- serviço de criação de aditivo com múltiplos ajustes
- aplicação dos efeitos no contrato
- geração automática de landmarks
- geração de eventos contratuais
- auditoria coerente

Resultado esperado:

- backend passa a refletir integralmente o novo modelo

## Etapa 4. Redesenho da UI de aditivos

O formulário de aditivo deve mudar de lógica.

### Em vez de:

- tipo do aditivo
- descrição ampla
- poucos indícios dos efeitos

### Passa a ser:

- número do aditivo
- data de assinatura
- observações gerais
- lista de ajustes adicionáveis

Cada ajuste teria um subformulário específico.

Exemplos:

- adicionar ajuste `Alteração de prazo`
  - campo `nova data final`
- adicionar ajuste `Reajuste`
  - campo `percentual`
  - campo `data de aplicação`
- adicionar ajuste `Rescisão`
  - campo `motivo`
  - campo `data de término`

Na camada documental:

- o upload do PDF continua na área documental do contrato
- a UI permite marcar que aquele PDF corresponde a determinado aditivo
- a aba de aditivos apenas referencia esses documentos, sem manter um acervo próprio

## Etapa 5. Revisão da experiência de leitura

No detalhe do contrato:

- aba de aditivos mostra a lista formal
- detalhe do aditivo mostra seus ajustes
- landmarks ganham destaque na visão geral ou linha do tempo

## Etapa 6. Revisão de relatórios e dashboard

Depois da reforma:

- o prazo contratual passa a depender diretamente de `contract.endDate`
- landmarks podem alimentar painéis
- aditivos passam a ser fonte confiável de leitura operacional e formal

---

## 9. Benefícios esperados

### Clareza de domínio

- o aditivo deixa de ser um rótulo ambíguo
- o foco passa a ser a alteração concreta

### Melhor UX

- o editor sabe exatamente o que está alterando
- cada ajuste passa a ter formulário próprio

### Melhor consistência técnica

- sai duplicidade entre `type` e `adjusts`
- entra um modelo mais coeso

### Melhor leitura operacional

- landmarks organizam os marcos contratuais
- relatórios e dashboards ganham mais previsibilidade

### Repositório documental coerente

- documentos continuam centralizados no contrato
- não há fragmentação do acervo
- a rastreabilidade do aditivo é mantida por referência, não por duplicação estrutural

---

## 10. Riscos e cuidados

### 10.1. Escopo

Essa mudança é estrutural. Ela afeta:

- banco
- backend
- frontend
- relatórios
- histórico contratual

### 10.2. Nome dos tipos de ajuste

É importante evitar nomes genéricos demais. O ideal é que cada ajuste represente uma ação contratual de negócio.

### 10.3. Ajustes que afetam múltiplas áreas

Alguns ajustes, como `SERVICE_ADDITION`, podem ter impacto em:

- produtos vinculados
- escopo
- landmarks
- relatórios

Esses efeitos precisam ser explicitamente tratados.

---

## 11. Recomendação final

Antes de qualquer nova feature em aditivos, recomenda-se executar esta reforma agora, porque:

- o sistema ainda não entrou em produção
- os dados atuais não precisam ser preservados
- o módulo de aditivos é central para a operação
- ampliar o modelo atual tende a aumentar dívida conceitual

Portanto, a recomendação é:

1. fechar o modelo-alvo
2. refatorar schema e backend
3. refazer a UI de aditivos
4. só depois retomar novas regras contratuais

---

## 12. Síntese executiva

### Decisão proposta

- aditivo deixa de ter `type` e `title`
- passa a ser um contêiner formal de ajustes
- seus PDFs continuam no repositório documental do contrato
- cada ajuste altera concretamente o contrato
- landmarks passam a registrar os marcos contratuais relevantes

### Consequência

O sistema ganha:

- coerência de domínio
- clareza operacional
- melhor rastreabilidade
- melhor base para evolução futura
