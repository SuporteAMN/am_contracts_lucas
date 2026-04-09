# Repository Design Guidelines

> Documento complementar ao guia `backend-conventions.md`, focado apenas na camada de persistencia.

Projeto: AMContracts  
Escopo: Backend

---

# 1. Objetivo

Este documento define as diretrizes para a implementação da camada **Repository** no backend do sistema **AMContracts**.

A camada Repository é responsável por encapsular o acesso à base de dados, garantindo:

- isolamento da lógica de persistência
- separação entre domínio e infraestrutura
- padronização das consultas ao banco
- facilidade de manutenção e evolução

---

# 2. Papel da Camada Repository

Repositories são responsáveis por:

- executar queries no banco
- encapsular operações Prisma
- fornecer uma interface clara de persistência para os services

Repositories **não implementam regras de negócio**.

---

# 3. Fluxo Arquitetural

A arquitetura segue o fluxo:

Routes  
↓  
Controllers  
↓  
Services  
↓  
Repositories  
↓  
Database

Responsabilidades:

Controllers  
Interface HTTP

Services  
Regras de domínio

Repositories  
Persistência

---

# 4. Repositories não implementam lógica de domínio

Repositories devem conter **apenas lógica de acesso ao banco**.

Exemplo incorreto:

```
if (!contract) {
  throw new Error("Contract must have at least two parties")
}
```

Essa regra pertence ao **service**.

---

# 5. Estrutura de um Repository

Cada módulo possui seu próprio repository.

Exemplo:

```
modules/Product/productRepository.ts
```

Estrutura típica:

```
export const productRepository = {

  async create(data) {
    return prisma.product.create({ data })
  },

  async findAll() {
    return prisma.product.findMany()
  },

  async findById(id) {
    return prisma.product.findUnique({
      where: { id }
    })
  }

}
```

---

# 6. Repositories não conhecem HTTP

Repositories **nunca devem**:

- acessar req
- acessar res
- retornar status HTTP
- lançar erros de negócio

Repositories apenas retornam dados.

---

# 7. Uso obrigatório do Prisma Client centralizado

O Prisma Client deve ser importado do módulo central:

```
src/config/prisma.ts
```

Exemplo:

```
import { prisma } from "../../config/prisma.js"
```

Isso garante uma única instância do client.

---

# 8. Uso de select para evitar overfetch

Sempre que possível, utilizar `select` para limitar os campos retornados.

Exemplo:

```
return prisma.user.findMany({
  select: {
    id: true,
    name: true,
    email: true
  }
})
```

Benefícios:

- reduz payload
- melhora performance
- evita exposição de dados sensíveis

---

# 9. Evitar retorno de campos sensíveis

Campos sensíveis nunca devem ser retornados por padrão.

Exemplo:

- passwordHash
- tokens
- secrets

Esses campos devem ser omitidos usando `select`.

---

# 10. Uso de include

`include` deve ser utilizado apenas quando necessário.

Exemplo:

```
return prisma.contract.findUnique({
  where: { id },
  include: {
    parties: true
  }
})
```

Evitar includes desnecessários para prevenir consultas pesadas.

---

# 11. Evitar N+1 queries

Sempre que possível, preferir queries com `include` ou `join` implícito do Prisma em vez de múltiplas consultas sequenciais.

Exemplo ruim:

```
const contracts = await prisma.contract.findMany()

for (const contract of contracts) {
  const parties = await prisma.contractParty.findMany(...)
}
```

Exemplo melhor:

```
return prisma.contract.findMany({
  include: {
    parties: true
  }
})
```

---

# 12. Nomeação de métodos

Métodos do repository devem seguir convenções claras.

Exemplos recomendados:

createProduct  
findProductById  
findProductByName  
listProducts  
updateProduct  
deleteProduct

Evitar nomes genéricos como:

process  
handle  
execute

---

# 13. Retorno de dados

Repositories devem retornar diretamente os objetos retornados pelo Prisma.

Exemplo:

```
return prisma.product.findUnique({
  where: { id }
})
```

A transformação de dados deve ocorrer no **service**, se necessário.

---

# 14. Transações

Quando múltiplas operações de persistência precisarem ser executadas de forma atômica, utilizar transações Prisma.

Exemplo:

```
await prisma.$transaction([
  prisma.contract.create(...),
  prisma.contractParty.create(...)
])
```

---

# 15. Consistência entre módulos

Todos os módulos devem seguir este padrão de repository.

Aplicável a:

UserRepository  
PartnerRepository  
ContractRepository  
ContractPartyRepository  
ProductRepository  
ContractProductRepository

---

# 16. Benefícios desta abordagem

A padronização da camada repository proporciona:

- isolamento da lógica de persistência
- menor acoplamento com Prisma
- facilidade de refatoração
- maior previsibilidade arquitetural
- melhor performance de queries

---

# 17. Status

Estas diretrizes são obrigatórias para todos os repositories do backend do projeto.

Novos módulos devem seguir integralmente estas convenções.
