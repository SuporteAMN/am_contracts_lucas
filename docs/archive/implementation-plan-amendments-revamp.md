# Plano Técnico de Implementação: Revamp de Aditivos

> Arquivo historico de planejamento. Use como contexto de decisao, nao como plano corrente de execucao.

## Objetivo

Este plano traduz a proposta de remodelagem dos aditivos para uma sequência executável de implementação no código.

Escopo:

- refatorar modelagem de aditivos
- introduzir `ContractLandmark`
- manter repositório documental único no contrato
- refazer o backend de aplicação
- refazer a UI de aditivos

Premissa:

- a base atual é mock
- não haverá esforço de retrocompatibilidade de dados

---

## Visão de execução

### Ordem macro

1. fechar o schema Prisma
2. gerar migration destrutiva limpa
3. refatorar backend de aditivos
4. introduzir landmarks
5. refazer endpoints e payloads
6. refazer UI de aditivos
7. adaptar detalhe do contrato e listagens
8. revisar documentos, dashboard e relatórios
9. revalidar homologação contratual

---

## Fase 1. Reforma do schema Prisma

## Objetivo

Estabelecer a nova estrutura persistente do domínio.

## Arquivo principal

- [schema.prisma](/F:/dev/projects/javascript/codex-contracts-manager/api/prisma/schema.prisma)

## Mudanças previstas

### Remover

- `enum AmendmentType`
- `model Amendment.title`
- `model Amendment.type`
- `model Amendment.effectiveDate`
- `model Amendment.description`
- `model AmendmentAdjust`

### Criar / renomear

- `enum AmendmentAdjustmentType`
- `enum ContractLandmarkType`
- `model AmendmentAdjustment`
- `model ContractLandmark`

### Ajustar

- `model Amendment`
- `model Contract`
- `model Document`

## Resultado esperado

- schema limpo e coerente com o novo domínio

## Critério de pronto

- Prisma compila
- enums e models novos refletem exatamente o modelo-alvo

---

## Fase 2. Migration e reset local

## Objetivo

Aplicar a nova estrutura na base de desenvolvimento.

## Ações previstas

- gerar migration nova
- resetar a base local se necessário
- regenerar client Prisma

## Arquivos envolvidos

- pasta `api/prisma/migrations`
- client gerado em `api/src/generated/prisma`

## Resultado esperado

- banco alinhado ao novo modelo
- client Prisma recompilado

## Critério de pronto

- `prisma generate` ok
- `prisma migrate deploy` ou fluxo equivalente ok

---

## Fase 3. Refatoração do backend de aditivos

## Objetivo

Substituir a lógica atual baseada em `type + adjusts` por um modelo centrado apenas em ajustes.

## Arquivos principais

- [contractAmendmentSchemas.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/ContractAmendment/contractAmendmentSchemas.ts)
- [contractAmendmentService.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/ContractAmendment/contractAmendmentService.ts)
- [contractAmendmentRepository.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/ContractAmendment/contractAmendmentRepository.ts)
- [contractAmendmentController.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/ContractAmendment/contractAmendmentController.ts)
- [contractAmendmentRoutes.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/ContractAmendment/contractAmendmentRoutes.ts)

## Mudanças previstas

### Payload de criação

Em vez de:

- `amendmentNumber`
- `type`
- `effectiveDate`
- `description`
- `notes`
- `adjusts`

Passa a ser:

- `amendmentNumber`
- `signatureDate`
- `notes`
- `adjustments[]`

### Regras do service

- validar os tipos de ajuste
- validar os parâmetros de cada ajuste
- aplicar cada efeito no contrato
- gerar landmarks correspondentes
- gerar contract events correspondentes
- registrar auditoria

## Resultado esperado

- criação de aditivo completamente orientada por ajustes

## Critério de pronto

- não existir mais dependência de `AmendmentType`
- não existir mais lógica especial de renovação por `type`
- todos os efeitos relevantes dependerem apenas dos ajustes

---

## Fase 4. Criação da camada de landmarks

## Objetivo

Registrar os marcos materiais do contrato em estrutura própria.

## Arquivos previstos

- novo módulo:
  - `api/src/modules/ContractLandmark/contractLandmarkRepository.ts`
  - `api/src/modules/ContractLandmark/contractLandmarkService.ts`
- ou implementação inicial dentro do domínio de contratos, se quisermos começar mais leve

## Responsabilidades

- criar landmark ao aplicar ajuste
- definir payload resumido por tipo
- manter consistência temporal

## Resultado esperado

- todo ajuste relevante gera landmark

## Critério de pronto

- contrato passa a ter linha de marcos coerente

---

## Fase 5. Revisão do backend de contratos

## Objetivo

Adequar contratos ao novo fluxo derivado dos ajustes.

## Arquivos principais

- [contractService.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/Contract/contractService.ts)
- [contractRepository.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/Contract/contractRepository.ts)
- [contractController.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/Contract/contractController.ts)
- [contractSchemas.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/Contract/contractSchemas.ts)

## Mudanças previstas

- remover qualquer dependência de vigência inferida a partir de `type` do aditivo
- garantir que `Contract.endDate` reflita o estado operacional corrente
- incluir landmarks na leitura do detalhe do contrato, se necessário

## Resultado esperado

- o contrato volta a ser o retrato operacional corrente

## Critério de pronto

- dashboard, alertas e relatórios conseguem operar apenas com o estado atualizado do contrato

---

## Fase 6. Documentos e vínculo com aditivos

## Objetivo

Manter repositório documental único do contrato, sem quebrar a rastreabilidade dos aditivos.

## Arquivos principais

- [documentService.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/Document/documentService.ts)
- [documentRepository.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/Document/documentRepository.ts)
- [documentController.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/Document/documentController.ts)

## Mudanças previstas

- reforçar `contractId` como eixo do acervo
- manter `amendmentId` apenas como referência opcional
- revisar tipos documentais, se necessário
- garantir que a UI de aditivos apenas referencie documentos do contrato

## Resultado esperado

- nenhum sub-repositório documental “próprio” do aditivo

## Critério de pronto

- documentos continuam centralizados
- rastreabilidade do aditivo continua íntegra

---

## Fase 7. Redesenho do frontend de aditivos

## Objetivo

Trocar a UI de aditivos baseada em tipo por uma UI baseada em ajustes.

## Arquivo principal

- [ContractDetailView.vue](/F:/dev/projects/javascript/codex-contracts-manager/web/src/views/ContractDetailView.vue)

## Mudanças previstas

### Formulário de novo aditivo

Em vez de:

- número
- tipo
- vigência
- descrição
- observações

Passa a ser:

- número do aditivo
- data de assinatura
- observações gerais
- área para adicionar um ou mais ajustes

### Formulários por tipo de ajuste

Exemplos:

- alteração de prazo
- reajuste
- rescisão
- acréscimo de serviços
- remoção de serviços
- alteração de escopo

## Resultado esperado

- o editor enxerga claramente o que será alterado no contrato

## Critério de pronto

- não existir mais seleção de `tipo de aditivo`
- todo aditivo novo nascer com pelo menos um ajuste explícito

---

## Fase 8. Leitura do detalhe do contrato

## Objetivo

Adaptar a leitura contratual para o novo modelo.

## Arquivos principais

- [ContractDetailView.vue](/F:/dev/projects/javascript/codex-contracts-manager/web/src/views/ContractDetailView.vue)
- [style.css](/F:/dev/projects/javascript/codex-contracts-manager/web/src/style.css)

## Mudanças previstas

- aba de aditivos passa a listar instrumentos formais
- detalhe do aditivo mostra:
  - assinatura
  - ajustes
  - efeitos aplicados
  - documentos relacionados no repositório do contrato
- landmarks passam a aparecer na visão geral ou em seção própria

## Resultado esperado

- leitura formal e operacional mais clara

## Critério de pronto

- o usuário consegue entender o aditivo sem depender de inferência pelo tipo

---

## Fase 9. Revisão de relatórios, dashboard e vigência

## Objetivo

Garantir que a nova modelagem alimente corretamente os painéis e exportações.

## Arquivos prováveis

- [contractReportService.ts](/F:/dev/projects/javascript/codex-contracts-manager/api/src/modules/Contract/contractReportService.ts)
- [HomeView.vue](/F:/dev/projects/javascript/codex-contracts-manager/web/src/views/HomeView.vue)
- [ContractsView.vue](/F:/dev/projects/javascript/codex-contracts-manager/web/src/views/ContractsView.vue)

## Mudanças previstas

- confirmar que a vigência operacional decorre do `Contract.endDate`
- confirmar que landmarks podem aparecer como leitura contextual
- revisar contagem de aditivos e exibição de marcos

## Resultado esperado

- relatórios e alertas coerentes com a nova estrutura

## Critério de pronto

- nenhuma lógica de prazo depender mais do modelo legado de aditivo

---

## Fase 10. Testes e homologação

## Objetivo

Revalidar o núcleo contratual após a ruptura.

## Frentes de teste

- criação de contrato principal
- criação de contrato vinculado
- criação de aditivo com um ajuste
- criação de aditivo com múltiplos ajustes
- alteração de prazo
- reajuste
- rescisão
- adição e remoção de serviços
- documentos do contrato relacionados a aditivos
- landmarks no detalhe e no fluxo de leitura
- impacto em dashboard e relatórios

## Critério de pronto

- fluxo contratual recomposto ponta a ponta

---

## Dependências e riscos

### Dependências

- schema fechado
- tipos de ajuste definitivamente aprovados
- política documental consolidada

### Riscos

- escopo crescer demais se landmarks já nascerem com excesso de ambição
- tentar reter compatibilidade do modelo atual sem necessidade
- deixar UI e backend desalinhados novamente

### Mitigação

- atacar em fases
- validar cada fase com build
- homologar o contrato ao fim de cada bloco funcional

---

## Ordem recomendada de execução real

1. `schema.prisma`
2. migration/reset local
3. repositories e services de aditivos
4. service/estrutura de landmarks
5. ajustes em contratos e documentos
6. UI de aditivos
7. leitura do detalhe do contrato
8. dashboard/relatórios
9. homologação

---

## Resultado final esperado

Ao final dessa refatoração:

- o contrato continua sendo o centro operacional
- o aditivo vira instrumento formal enxuto
- os ajustes passam a representar as alterações reais
- landmarks passam a organizar os marcos do contrato
- documentos continuam em repositório único do contrato
- a base fica mais coerente para produção
