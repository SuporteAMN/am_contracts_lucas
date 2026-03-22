# Changelog

Todas as mudanças relevantes deste projeto passam a ser registradas aqui em alto nível, complementando o histórico técnico do Git, as migrations e a documentação arquitetural.

## Em andamento

### Consolidação contratual pós-v0.4.0

- refatoração dos aditivos para instrumento formal com ajustes estruturados
- introdução de `ContractLandmark` como camada operacional derivada
- edição de aditivos com reaplicação dos ajustes no contrato
- isolamento da suíte de testes da API em base própria de teste
- homologação funcional inicial concluída nos módulos centrais
- preparação da implantação local dirigida e da coleta estruturada de feedback
- refinamentos de UX no detalhe do contrato e no shell autenticado

## v0.4.0

Status: baseline atual de homologação controlada

### Entregas principais

- domínio contratual evoluído para aditivos estruturados com `Amendment`, `AmendmentAdjust` e `ContractEvent`
- documentos com metadados no PostgreSQL e binários no MinIO
- upload real e abertura autenticada de PDFs
- dashboard operacional redesenhado para foco em vigências e acompanhamento
- relatório Excel de vigências para apoio à reunião mensal
- UX operacional refinada em login, contratos, auditoria e listagens
- primeira rodada forte de segurança e programação defensiva concluída
- inclusão de CNPJ em parceiros com validação local, unicidade e suporte completo na UI

### Segurança incorporada nesta fase

- invalidação de access token após troca ou reset de senha
- deleção lógica de usuário preservando auditoria
- `helmet` no backend
- rate limit em autenticação, downloads e relatórios
- validação defensiva de PDF além do MIME type declarado
- tratamento de erro mais defensivo
- sanitização de filename em downloads documentais

## v0.3.0-mvp

Status: tag real e pre-release

### Entregas principais

- baseline operacional do sistema
- frontend navegável com módulos centrais
- auditoria administrativa
- UX amadurecida para uso real

## v0.2.0-foundation

Status: tag real

### Entregas principais

- consolidação da arquitetura inicial do backend
- refresh token, autenticação fortalecida e módulos centrais estabilizados
- documentação arquitetural inicial consolidada

## v0.1.0

Status: estimada retrospectivamente

### Entregas principais

- primeira baseline funcional do backend
- usuários, autenticação, contratos e partes contratuais já operacionais

## Observação

Arquivos de `_project` continuam sendo base local de planejamento e histórico operacional, enquanto este changelog passa a servir como registro resumido e cumulativo da evolução do sistema.
