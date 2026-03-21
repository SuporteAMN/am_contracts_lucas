# Regras de Negócio Vigentes: Contratos e Aditivos

## Objetivo

Este documento consolida, de forma formal, as regras de negócio **atualmente vigentes na base de código** para os módulos de `Contratos` e `Aditivos`.

Ele descreve:

- o comportamento hoje implementado
- os efeitos operacionais efetivos no sistema
- os pontos ainda frágeis de modelagem
- os temas que merecem revisão antes de novas evoluções estruturais

Importante:

- este documento descreve o **estado atual do código**
- ele **não** representa, necessariamente, o modelo de domínio ideal ou final

---

## 1. Contratos

### 1.1. Natureza da entidade

O contrato é a entidade central da base contratual. Ele possui, entre outros, os seguintes campos relevantes:

- número do contrato
- título
- descrição
- tipo do contrato
- data de início
- data de fim
- status
- motivo de status
- data de encerramento
- certame vinculado
- contrato pai
- observações

### 1.2. Campos mínimos obrigatórios

No cadastro de contrato, o sistema exige:

- `contractNumber`
- `title`
- `contractType`
- `startDate`
- `endDate`

### 1.3. Regras de unicidade

- o número do contrato deve ser único na base
- não é permitido cadastrar dois contratos com o mesmo número

### 1.4. Regras de consistência temporal

- a data de início não pode ser posterior à data de fim
- a data de encerramento não pode ser anterior à data de início

Essas regras valem tanto para criação quanto para atualização.

### 1.5. Regras de status

Os status `RESCINDIDO` e `ANULADO` exigem motivo obrigatório.

Se o contrato estiver em um desses estados e `statusReason` vier vazio, o backend rejeita a operação.

### 1.6. Tipos de contrato

Hoje o sistema trabalha com dois tipos:

- `PRINCIPAL`
- `VINCULADO`

### 1.7. Regras de vínculo entre contratos

#### Contrato principal

- não pode receber `parentContractId`

#### Contrato vinculado

- exige `parentContractId`
- o contrato pai precisa existir
- o contrato pai deve ser do tipo `PRINCIPAL`
- o contrato não pode ser pai de si mesmo

### 1.8. Leitura conceitual atual do contrato vinculado

Pelo estado atual da base de código, o contrato vinculado está sendo tratado como um **contrato autônomo relacionado**, e não como simples apenso documental.

Na prática, ele mantém:

- número próprio
- vigência própria
- status próprio
- detalhe próprio

Isso significa que o conceito de `VINCULADO` **ainda não está fechado no domínio** e permanece como ponto de revisão pós-release.

### 1.9. Vínculo com certame

Quando um contrato é associado a um certame:

- o certame precisa existir
- o certame não pode estar cancelado

O sistema rejeita contratos vinculados a certames `CANCELLED`.

### 1.10. Parte contratante institucional padrão

Ao criar um contrato `PRINCIPAL`, o sistema tenta vincular automaticamente uma parte contratante institucional padrão.

Hoje essa lógica funciona assim:

- busca um parceiro ativo com o nome definido em `DEFAULT_CONTRACTING_PARTNER_NAME`
- se a variável não estiver definida, usa o fallback institucional configurado na aplicação
- esse parceiro é vinculado ao contrato como `CONTRATANTE`, `isPrimary = true`, `signOrder = 1`

Se esse parceiro institucional não existir:

- o contrato principal não é criado

### 1.11. Sugestão automática de numeração

O sistema implementa uma lógica de apoio para sugerir o próximo número livre do ano corrente.

Essa lógica:

- analisa os números já existentes
- tenta inferir o padrão predominante
- aceita formatos do tipo:
  - `ano-sequência`
  - `sequência-ano`
- preserva:
  - prefixo
  - separador
  - largura do sequencial

Importante:

- isso é uma **sugestão**
- não é uma regra rígida de formatação
- a única regra obrigatória de numeração hoje é a unicidade

### 1.12. Listagem operacional

Na listagem de contratos, o sistema hoje já expõe:

- contratado principal
- certame vinculado
- contador de aditivos

Além disso:

- a vigência relevante destacada na UI é a data final
- a abertura para aditivos já pode ocorrer diretamente a partir da listagem

---

## 2. Aditivos

### 2.1. Natureza da entidade

O aditivo é uma entidade formal vinculada a um contrato.

Hoje ele possui, entre outros:

- número do aditivo
- tipo do aditivo
- data efetiva
- data de assinatura
- descrição
- observações
- lista de ajustes (`adjusts`)

### 2.2. Campos hoje exigidos no backend

Para criação de aditivo, o backend exige:

- `amendmentNumber`
- `type`
- `effectiveDate`
- `description`

`signatureDate` é opcional.

### 2.3. Regras estruturais de validação

#### Numeração

- o número do aditivo deve ser positivo
- não pode haver repetição de número de aditivo dentro do mesmo contrato

#### Datas

- a data efetiva não pode ser anterior à data de assinatura

#### Ajustes

Cada ajuste:

- deve ter um `adjustType`
- deve trazer ao menos `previousValue` ou `newValue`

Além disso:

- não pode haver tipos de ajuste duplicados no mesmo aditivo
- a exceção é `OTHER`, que pode coexistir como ajuste complementar

### 2.4. Tipos de aditivo hoje previstos

O sistema hoje ainda mantém um campo `type` para o aditivo, com opções como:

- `RENEWAL`
- `PRICE_ADJUSTMENT`
- `TERM_CHANGE`
- `SCOPE_CHANGE`
- `TERMINATION`
- `MIXED`
- `OTHER`

### 2.5. Ajustes atualmente suportados

Os efeitos estruturais do aditivo são controlados pelos `adjusts`, com estes tipos:

- `START_DATE`
- `END_DATE`
- `CURRENT_VALUE`
- `STATUS`
- `AUTO_RENEWAL`
- `PAYMENT_TERMS`
- `SCOPE_SUMMARY`
- `TERMINATION_DATE`
- `OTHER`

### 2.6. Efeitos hoje implementados no contrato

Quando um aditivo traz ajustes, o sistema pode alterar diretamente o contrato.

#### `START_DATE`

- atualiza a data de início do contrato

#### `END_DATE`

- atualiza a data de fim do contrato

#### `CURRENT_VALUE`

- atualiza o valor atual do contrato

#### `STATUS`

- atualiza o status do contrato

#### `AUTO_RENEWAL`

- atualiza o indicador de renovação automática

#### `PAYMENT_TERMS`

- atualiza as condições de pagamento

#### `SCOPE_SUMMARY`

- atualiza o resumo de escopo

#### `TERMINATION_DATE`

- atualiza a data de encerramento/rescisão
- se não houver ajuste explícito de status, o contrato passa a `RESCINDIDO`

#### `OTHER`

- não altera estrutura do contrato
- apenas registra efeito complementar em histórico

### 2.7. Renovação e vigência operacional

Hoje existe uma regra adicional para o tipo `RENEWAL`.

Se o aditivo for do tipo `RENEWAL` e não trouxer explicitamente um ajuste `END_DATE`, o sistema injeta automaticamente um ajuste implícito:

- `adjustType = END_DATE`
- `previousValue = endDate atual do contrato`
- `newValue = effectiveDate do aditivo`

Efeito prático:

- a vigência operacional do contrato é atualizada
- o histórico continua registrado no aditivo

### 2.8. Histórico e rastreabilidade

O módulo de aditivos gera rastreabilidade em duas camadas:

#### Auditoria transversal

- criação do aditivo
- atualização de metadados do aditivo

#### Eventos contratuais

- `AMENDMENT_CREATED`
- `AMENDMENT_APPLIED`
- e eventos derivados, conforme os ajustes:
  - `CONTRACT_RENEWED`
  - `CONTRACT_VALUE_CHANGED`
  - `CONTRACT_TERMINATED`
  - `AMENDMENT_APPLIED`
  - `OTHER`

---

## 3. Leitura crítica do estado atual dos aditivos

### 3.1. Regra já implementada no backend

As regras de alteração contratual por meio de aditivos **já existem no backend**, por meio dos `adjusts`.

Ou seja:

- a aplicação de efeitos no contrato existe
- o histórico de alteração existe
- a persistência dos ajustes existe

### 3.2. Fragilidade atual de UX e modelagem

Apesar disso, a experiência atual do formulário transmite outra percepção:

- o formulário pede o **tipo** do aditivo
- mas não conduz explicitamente o editor à definição dos **ajustes**
- isso faz parecer que o tipo do aditivo, sozinho, resolveria o efeito
- na prática, os efeitos reais dependem dos `adjusts`

Esse descompasso gera ambiguidade de domínio.

### 3.3. Problema conceitual atual

No estado atual, há duas camadas parcialmente redundantes:

- `type` do aditivo
- `adjusts` do aditivo

Como os `adjusts` já representam a natureza concreta das alterações contratuais, o `type` passa a competir semanticamente com eles.

Em termos de domínio, isso enfraquece a clareza.

### 3.4. Leitura mais aderente ao domínio

A leitura que hoje parece mais consistente é:

- aditivo é um instrumento de alteração contratual
- o que realmente importa são os **efeitos concretos** que ele produz
- esses efeitos devem ser selecionados explicitamente pelo editor
- cada efeito deve alterar o contrato correspondente
- o histórico deve ficar preservado no próprio aditivo

Nessa visão:

- o campo `type` do aditivo perde relevância
- ou passa a ser meramente classificatório/secundário
- enquanto os `adjusts` viram o centro do modelo

### 3.5. Recomendação estratégica

Antes de ampliar o módulo de aditivos, faz sentido:

1. revisar a modelagem conceitual
2. decidir se:
   - o `type` permanece
   - ou os `adjusts` passam a ser a única fonte de verdade do efeito contratual
3. redesenhar o formulário para tornar os efeitos explícitos
4. alinhar UI, regras de negócio e persistência em torno dessa decisão

---

## 4. Pontos frágeis de modelagem atualmente identificados

### 4.1. Contrato vinculado

O conceito de contrato vinculado ainda não está fechado.

Hoje ele funciona como contrato autônomo relacionado, mas ainda há dúvida de domínio sobre:

- se deve ter número próprio
- se deve ter vigência própria
- se deve ser tratado como contrato pleno ou como apenso derivado

### 4.2. Tipo de aditivo versus ajustes

Hoje há duplicidade semântica entre:

- tipo do aditivo
- ajustes aplicados

Esse ponto deve ser polido antes de expansão maior do módulo.

### 4.3. Data efetiva versus nova vigência

No modelo atual, especialmente em renovação, a `effectiveDate` acaba funcionando também como base da nova vigência operacional.

Isso funciona, mas pode não ser suficiente em cenários mais ricos de negócio.

### 4.4. Edição posterior de aditivos já aplicados

Hoje a criação de aditivo aplica efeitos contratuais. Já a atualização de aditivo está centrada em metadados.

Esse ponto merece uma decisão mais explícita:

- aditivo aplicado pode ser reprocessado?
- ou deve ser tratado como registro formal imutável?

---

## 5. Direção recomendada antes de novas evoluções

Antes de codificar novas regras profundas em aditivos, recomenda-se:

1. consolidar o conceito de `Contrato Vinculado`
2. revisar o modelo conceitual de `Aditivo`
3. decidir se os `adjusts` serão o núcleo único da alteração contratual
4. redesenhar o formulário de aditivos a partir dessa decisão
5. só então ampliar regras de negócio adicionais

---

## 6. Situação atual resumida

### Contratos

- módulo funcional
- regras centrais implementadas
- vínculo com certame controlado
- principal x vinculado já operacional, mas ainda conceitualmente revisável

### Aditivos

- backend com aplicação de efeitos já implementada
- histórico e eventos já implementados
- UX e modelagem ainda não plenamente coerentes com a profundidade da regra existente

---

## 7. Conclusão

O sistema já possui base real e relevante para gestão contratual, inclusive com aplicação automática de efeitos por aditivos. Contudo, o módulo de aditivos ainda demanda **polimento conceitual** para que:

- a interface reflita corretamente a lógica do backend
- as regras de negócio fiquem mais transparentes para o editor
- o modelo de domínio se torne mais consistente e sustentável

Este documento deve servir como referência do **estado atual** e como ponto de partida para a próxima rodada de revisão de modelagem.
