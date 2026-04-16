# Configuracao do Servidor de E-mail

Este guia explica como habilitar o envio de e-mails do AMContracts.

Hoje o sistema usa e-mail para:

- recuperacao de senha
- envio de credenciais iniciais quando um administrador cria um novo usuario
- reemissao de acesso inicial

## O que precisa existir

Voce precisa ter acesso a um servidor SMTP valido.

As informacoes normalmente pedidas ao responsavel pela infraestrutura de e-mail sao:

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASSWORD`
- `MAIL_FROM`
- `FRONTEND_BASE_URL`

## Onde configurar

### Se a API roda em Docker

Preencha no arquivo:

- `.env.docker`

### Se a API roda fora do Docker

Preencha no arquivo:

- `api/.env`

## Variaveis obrigatorias

### `FRONTEND_BASE_URL`

URL real que o usuario acessa no navegador.

Exemplos:

- `http://localhost:5173`
- `http://192.168.0.50:5173`
- `https://contratos.seudominio.org.br`

Essa URL e usada para montar:

- o link de recuperacao de senha
- o link de acesso inicial no e-mail

### `MAIL_FROM`

Endereco remetente exibido ao usuario.

Exemplo:

- `no-reply@seudominio.com.br`

### `SMTP_HOST`

Endereco do servidor SMTP.

Exemplo:

- `smtp.office365.com`
- `smtp.gmail.com`
- `mail.seudominio.com.br`

### `SMTP_PORT`

Porta do servidor SMTP.

Exemplos comuns:

- `587`
- `465`

### `SMTP_SECURE`

Define se a conexao usa SSL/TLS direto.

Valores:

- `true`
- `false`

Regra pratica:

- use `true` normalmente com porta `465`
- use `false` normalmente com porta `587`

### `SMTP_USER`

Usuario da autenticacao SMTP.

### `SMTP_PASSWORD`

Senha da autenticacao SMTP.

## Regras importantes

- `SMTP_USER` e `SMTP_PASSWORD` devem ser preenchidos juntos
- `MAIL_FROM` deve existir quando SMTP estiver configurado
- os segredos reais devem ficar apenas em arquivos locais, nunca em `.example`
- `FRONTEND_BASE_URL` precisa refletir o host real usado pelo usuario
- sem `FRONTEND_BASE_URL`, a API trata a configuracao de e-mail como invalida e responde `503`

## Exemplo para Docker

```env
FRONTEND_BASE_URL=http://192.168.0.50:5173
PASSWORD_RESET_TTL_MINUTES=30
MAIL_FROM=no-reply@seudominio.com.br
SMTP_HOST=smtp.seudominio.com.br
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=usuario_smtp
SMTP_PASSWORD=senha_smtp
```

## O que fazer depois de preencher

Se a API estiver em Docker:

```powershell
docker compose up --build -d api
```

Se a API estiver fora do Docker:

- reinicie o processo da API

## Como validar

### Recuperacao de senha

1. abra a tela de login
2. clique em `Esqueci minha senha`
3. informe um e-mail valido
4. confirme se o e-mail chega
5. abra o link recebido
6. redefina a senha

### Credencial inicial

1. entre como administrador
2. crie um novo usuario
3. confirme se o e-mail de acesso inicial chega
4. valide o login com a senha temporaria
5. confirme a troca obrigatoria de senha no primeiro acesso

### Reemissao de acesso inicial

1. abra a tela de usuarios
2. selecione um usuario ativo
3. clique em `Reemitir acesso inicial`
4. confirme se o novo e-mail chega
5. valide que a senha temporaria antiga deixa de funcionar

## Comportamento sem SMTP

Se o SMTP nao estiver configurado:

- a recuperacao publica de senha nao envia link
- o sistema orienta o usuario a contatar um administrador
- a criacao de usuario entra em fallback manual
- a reemissao de acesso inicial tambem pode cair em fallback manual

No fallback manual, o administrador recebe:

- senha temporaria
- URL de login

Essas informacoes devem ser entregues por canal seguro.

## Comportamento com configuracao invalida

Se houver configuracao parcial ou inconsistente de e-mail:

- a recuperacao publica de senha responde `503`
- a criacao e a reemissao administrativas de credenciais caem em entrega manual
- o sistema nao tenta tratar valores de exemplo como SMTP valido
- a mensagem de erro ou de fallback informa qual item obrigatorio esta ausente ou inconsistente

Exemplos comuns:

- `SMTP_USER` sem `SMTP_PASSWORD`
- `MAIL_FROM` ausente
- `FRONTEND_BASE_URL` ausente
- valores de exemplo ainda presentes, como `smtp.example.com` ou `change-this-smtp-user`

## Falha de entrega com SMTP configurado

Se o SMTP estiver configurado, mas o envio falhar em tempo de execucao:

- a criacao de usuario cai em entrega manual de credenciais
- a reemissao de acesso inicial tambem cai em entrega manual
- a recuperacao de senha invalida o token gerado naquela tentativa
- a API retorna mensagem explicita ao cliente em vez de `Internal server error`

## SMTP em Docker com inspecao TLS local

Em alguns hosts Windows, antivirus, proxy corporativo ou ferramentas de inspecao de trafego podem interceptar a conexao TLS entre o container da API e o `smtp.gmail.com`.

Quando isso acontece, o erro tipico e algo como:

- `self-signed certificate in certificate chain`

Isso nao significa, necessariamente, que a configuracao SMTP do sistema esteja errada. Muitas vezes e um problema de confianca da CA local dentro do container.

Interpretacao recomendada:

- trate esse cenario como uma caracteristica da infraestrutura local onde a API esta rodando
- nao trate isso como bug funcional do AMContracts por si so
- a necessidade de CA adicional depende do host/rede local, nao do usuario final que acessa o frontend

### Solucao de teste recomendada

O projeto suporta adicionar uma CA local extra ao container da API sem desabilitar a verificacao TLS.

Passos:

1. exporte o certificado raiz usado pela inspecao TLS do host ou da rede
2. salve o arquivo em:
   - `docker/certs/`
3. no `.env.docker`, preencha:

```env
NODE_EXTRA_CA_CERTS=/app/certs/local-smtp-root-ca.crt
```

4. recrie a API:

```powershell
docker compose up --build -d api
```

### Como funciona

- a pasta local `docker/certs/` e montada como somente leitura em `/app/certs` no container da API
- o Node.js passa a confiar no certificado adicional informado em `NODE_EXTRA_CA_CERTS`
- isso permite testar o Gmail SMTP em ambientes com inspecao TLS sem desligar a validacao de certificado

### Observacoes

- use isso apenas quando o ambiente realmente exigir
- nao desabilite TLS globalmente para contornar o problema
- esse certificado e especifico do ambiente onde a API esta rodando, nao do usuario final que abre o frontend
- em uma VM Ubuntu limpa ou em hospedagem de nuvem sem inspecao TLS local, esse passo normalmente nao sera necessario
- se o envio voltar a funcionar ao desabilitar temporariamente o antivirus do host, isso reforca o diagnostico de interceptacao TLS/CA local
- em ambientes institucionais, o contorno deve ser alinhado com a infra local: confiar a CA correta, ajustar proxy/inspecao ou rodar a API em host sem essa interceptacao

## Se nao funcionar

Confira:

- se `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` e `MAIL_FROM` foram preenchidos corretamente
- se `FRONTEND_BASE_URL` aponta para a URL real do frontend
- se o servidor SMTP aceita conexoes a partir da maquina ou container da API
- se o provedor exige senha de aplicativo em vez da senha normal
- se o remetente em `MAIL_FROM` precisa ser igual ao usuario autenticado

## Arquivos relacionados

- `README.md`
- `docs/getting-started/configuration-guide.md`
- `docs/getting-started/configuration-consistency-matrix.md`
- `docs/getting-started/containerized-installation-step-by-step.md`
