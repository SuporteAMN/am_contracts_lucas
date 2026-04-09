# Service Design Guidelines

> Documento complementar ao guia `backend-conventions.md`, focado apenas na camada de servicos e regras de dominio.

Projeto: AMContracts  
Escopo: Backend

---

# 1. Objetivo

Este documento define as diretrizes arquiteturais para a implementação da camada **Service** no backend do sistema **AMContracts**.

A camada Service representa o núcleo da lógica de domínio do sistema, sendo responsável por implementar regras de negócio e garantir a integridade do modelo de domínio.

Estas diretrizes visam garantir:

- separação clara de responsabilidades
- consistência entre módulos
- facilidade de manutenção
- previsibilidade arquitetural
- base sólida para evolução futura do sistema

---

# 2. Papel da Camada Service

A camada Service é responsável por:

- implementar regras de negócio
- validar invariantes de domínio
- coordenar operações entre repositories
- garantir integridade de dados do domínio
- lançar erros de domínio quando regras são violadas

Services representam operações de domínio, e não operações HTTP.

---

# 3. Fluxo Arquitetural

A arquitetura do backend segue o seguinte fluxo de camadas:

Routes  
↓  
Controllers  
↓  
Services  
↓  
Repositories  
↓  
Database

Responsabilidades de cada camada:

Routes  
Definição de rotas HTTP

Controllers  
Interface HTTP e validação de entrada

Services  
Regras de negócio

Repositories  
Persistência de dados

Database  
Armazenamento

---

# 4. Services não conhecem HTTP

Services não devem ter conhecimento da camada HTTP.

Services **nunca devem**:

- acessar req
- acessar res
- retornar statusCode
- retornar resposta HTTP
- acessar headers
- acessar query parameters
- decidir códigos HTTP

Exemplo incorreto:

return res.status(404).json({ message: "Product not found" })

Exemplo correto:

throw new Error("Product not found")

A tradução de erros para respostas HTTP ocorre exclusivamente na camada Controller.

---

# 5. Estrutura de um Service

Cada módulo deve possuir um service dedicado localizado dentro do próprio módulo.

Exemplo de estrutura:

modules/Product/productService.ts

Estrutura típica:

export const productService = {

async create(data: CreateProductInput) {
...
},

async findAll() {
...
},

async findById(id: string) {
...
}

}

---

# 6. Services lançam erros de domínio

Quando uma regra de negócio é violada, o service deve lançar um erro semântico.

Exemplo:

if (!product) {
throw new Error("Product not found")
}

Outro exemplo:

if (existingProduct) {
throw new Error("Product with this name already exists")
}

Estes erros serão posteriormente interpretados pelo controller através do mecanismo de error mapping.

---

# 7. Mensagens de erro devem ser estáveis

As mensagens de erro lançadas pelos services devem seguir as seguintes regras:

- devem ser previsíveis
- devem ser curtas
- devem ser semanticamente claras
- devem ser reutilizáveis no mapa de erro do controller

Exemplos recomendados:

User not found  
Product not found  
Contract not found  
Product with this name already exists  
Contract number already exists

Evitar mensagens dinâmicas como:

Product abc123 not found  
User john@example.com not found

Motivo: o sistema utiliza correspondência textual exata para mapear mensagens de erro para códigos HTTP.

---

# 8. Services validam regras de domínio

A camada Service é responsável por validar regras de negócio e invariantes de domínio.

Exemplo:

if (startDate > endDate) {
throw new Error("startDate cannot be greater than endDate")
}

Outro exemplo:

if (contractType === "LINKED" && !parentContractId) {
throw new Error("Linked contracts must have a parentContractId")
}

Controllers não devem implementar regras de negócio.

---

# 9. Services não validam schema HTTP

Validação estrutural de dados deve ocorrer na camada Controller através de Zod.

Services assumem que os dados recebidos já passaram por validação estrutural.

Exemplo incorreto no service:

if (!data.name) {
throw new Error("Name is required")
}

Esse tipo de validação pertence ao schema Zod.

---

# 10. Uso de Repository

Services devem acessar o banco exclusivamente através de repositories.

Exemplo correto:

const product = await productRepository.findById(id)

Evitar acesso direto ao Prisma dentro do service.

Exemplo incorreto:

prisma.product.findUnique(...)

Motivos:

- manter separação de responsabilidades
- facilitar testes unitários
- permitir refatoração da camada de persistência

---

# 11. Services podem orquestrar múltiplos repositories

Services podem coordenar múltiplos repositories para implementar regras de negócio complexas.

Exemplo:

ContractService  
↓  
ContractRepository  
PartnerRepository  
ContractPartyRepository

Essa abordagem permite implementar regras que envolvem múltiplas entidades do domínio.

---

# 12. Services devem ser idempotentes quando possível

Operações devem produzir o mesmo resultado quando executadas múltiplas vezes com os mesmos dados.

Exemplo:

- tentar criar produto com nome já existente deve gerar erro consistente
- tentar vincular produto já associado a um contrato deve gerar erro consistente

Isso evita inconsistências no domínio.

---

# 13. Services não implementam logging HTTP

Logging relacionado a requisições HTTP deve ocorrer em:

- middlewares
- controllers

Services devem permanecer focados exclusivamente na lógica de domínio.

---

# 14. Nomeação de métodos

Métodos da camada Service devem utilizar nomes semânticos claros.

Exemplos recomendados:

createProduct  
findProductById  
listProducts  
updateProduct  
deleteProduct

Evitar nomes genéricos como:

process  
handle  
execute

---

# 15. Convenção de retorno

Services devem retornar objetos de domínio, nunca estruturas HTTP.

Exemplo correto:

return product

Exemplo incorreto:

return {
status: 200,
data: product
}

---

# 16. Consistência entre módulos

Todos os módulos devem seguir o mesmo padrão de service.

Aplicável a:

AuthService  
UserService  
PartnerService  
ContractService  
ContractPartyService  
ProductService  
ContractProductService

---

# 17. Benefícios desta convenção

Esta abordagem proporciona:

- separação clara de responsabilidades
- services reutilizáveis
- controllers mais simples
- manutenção facilitada
- previsibilidade arquitetural
- facilidade para testes unitários

---

# 18. Evoluções futuras possíveis

Possíveis evoluções da camada service incluem:

- introdução de DomainError
- uso de Result/Either pattern
- transações Prisma
- logging estruturado
- observabilidade

Estas evoluções não alteram as diretrizes fundamentais estabelecidas neste documento.

---

# 19. Status

Estas diretrizes são obrigatórias para todos os services do backend do projeto.

Novos módulos devem seguir integralmente estas convenções.
