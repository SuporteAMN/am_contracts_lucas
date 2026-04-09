# Backend Conventions

> Documento vivo de convencoes gerais do backend. Para detalhes por camada, complemente a leitura com `repository-design-guidelines.md` e `service-design-guidelines.md`.

AMContracts

Este documento define as convenções arquiteturais e de implementação adotadas no backend do sistema **AMContracts**.

O objetivo é garantir:

- consistência entre módulos
- previsibilidade de comportamento
- facilidade de manutenção
- escalabilidade do código
- onboarding rápido de novos desenvolvedores

---

# 1. Stack Tecnológica

Backend construído com:

- Node.js
- Express
- TypeScript
- Prisma ORM
- PostgreSQL

Bibliotecas auxiliares:

- Zod (validação)
- JWT (autenticação)

---

# 2. Arquitetura

O sistema adota arquitetura **monolítica modular por domínio**, organizada em camadas.

Estrutura base:
src
├─ modules
│ ├─ Auth
│ ├─ User
│ ├─ Contract
│ ├─ Partner
│ ├─ ContractParty
│ └─ Product
│
├─ middlewares
├─ utils
├─ config
└─ routes

Cada módulo possui seus próprios arquivos de:
controller
service
repository
schemas
routes

---

# 3. Separação de Responsabilidades

## Controller

Responsável por:

- receber requisição HTTP
- validar entrada (Zod)
- chamar services
- converter erros em respostas HTTP

Controllers **não implementam regra de negócio**.

---

## Service

Responsável por:

- implementar regras de domínio
- validar invariantes do sistema
- orquestrar chamadas a repositories

Services **não conhecem HTTP**.

Services devem lançar erros usando mensagens estáveis:
throw new Error("Product not found")
throw new Error("Contract not found")

---

## Repository

Responsável por:

- acesso ao banco
- execução de queries Prisma

Repositories **não implementam regra de negócio**.

---

# 4. Validação de Entrada

Validação deve ser feita exclusivamente com **Zod**.

Cada módulo possui seus próprios schemas:
productSchemas.ts
contractSchemas.ts
userSchemas.ts

Validação ocorre no controller:
const data = createProductSchema.parse(req.body)

---

# 5. Tratamento de Erros

O sistema utiliza tratamento padronizado de erros baseado no utilitário:
utils/handleServiceError.ts

Responsabilidade do helper:

- converter erros lançados pelo service em resposta HTTP
- aplicar mapa de mensagens → status HTTP
- padronizar estrutura da resposta

Formato de retorno:
{
statusCode: number,
body: {
message: string
}
}

---

# 6. Tratamento de ZodError

Erros de validação devem ser tratados diretamente no controller.

Formato padrão:
return res.status(400).json({
message: "Validation error",
errors: formatZodError(error)
})

Validação de entrada **não passa pelo handleServiceError**.

---

# 7. Mapeamento de Erros

Cada controller deve possuir **um único mapa de erros**.

O mapa deve ser declarado no topo do arquivo.

Exemplo:
const productErrorMap = {
"Product not found": 404,
"Product with this name already exists": 409
}

Motivos:

- evitar repetição
- garantir consistência
- facilitar manutenção

---

# 8. Uso do handleServiceError

Nos controllers, o tratamento padrão deve ser:
const handled = handleServiceError(error, productErrorMap, 500)

return res
.status(handled.statusCode)
.json(handled.body)

---

# 9. Fallback de Erro

O fallback padrão deve ser:
500

Justificativa:

- erros 400 devem representar erro de entrada do cliente
- validação já é tratada por Zod
- erro não mapeado indica falha inesperada

---

# 10. Estrutura Padrão de Controller

Todo controller deve seguir o seguinte padrão:
try {

// execução do service

} catch (error) {

if (error instanceof ZodError) {
return res.status(400).json({
message: "Validation error",
errors: formatZodError(error)
})
}

const handled = handleServiceError(error, moduleErrorMap, 500)

return res
.status(handled.statusCode)
.json(handled.body)

}

---

# 11. Regras de Mensagens de Erro

Mensagens lançadas pelos services devem ser:

- estáveis
- curtas
- previsíveis

Exemplos corretos:
User not found
Product not found
Contract not found
Product with this name already exists

Evitar mensagens dinâmicas:
Product abc123 not found
Could not update product because database rejected operation

Motivo: o mapa de erros depende de correspondência exata de mensagem.

---

# 12. Consistência por Módulo

Todos os métodos de um mesmo controller devem utilizar:

- o mesmo errorMap
- o mesmo fallback
- o mesmo padrão de tratamento

Evitar misturar:

- respostas manuais
- tratamento parcial
- formatos diferentes de erro

---

# 13. Benefícios da Convenção

Esta padronização proporciona:

- consistência arquitetural
- previsibilidade das APIs
- manutenção simplificada
- base sólida para evolução futura
- preparação para middleware global de erros

---

# 14. Evoluções Futuras Possíveis

Possíveis melhorias futuras:

- erro tipado de domínio (`DomainError`)
- middleware global de erro
- catálogo centralizado de erros
- logging estruturado
- observabilidade

Essas evoluções não alteram a convenção atual, apenas a estendem.

---

# 15. Status

Esta convenção é **obrigatória para todos os módulos do backend**.

Deve ser aplicada em:

- Auth
- User
- Partner
- Contract
- ContractParty
- Product
- ContractProduct
 
---

# 16. Password Policy

Password management must be enforced at the backend layer.

Rules:

- new users must be created with a standard initial password
- the initial password must be changed on first access
- users must periodically change their password
- the new password cannot be equal to the current password
- the new password cannot be equal to the immediately previous password
- every user may change their own password
- `ADMIN` may change any user's password
- `ADMIN` may delete users

Password complexity:

- minimum 8 characters
- at least one uppercase letter
- at least one number
- at least one special character

When password update is pending or expired, business routes must respond with:

{
message: "Password change required"
}

Authentication routes required to support this flow:

- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `POST /auth/change-password`

---

# 17. Authentication Hardening

The backend must apply baseline protection for public authentication routes.

Minimum requirements:

- rate limit `POST /auth/login`
- rate limit `POST /auth/refresh`
- rate limit `POST /auth/logout`
- rate limit `POST /auth/change-password`

Sensitive events should generate audit logs when applicable:

- successful login
- session refresh
- logout
- user creation
- user update
- password change
- admin password reset
- user deletion
