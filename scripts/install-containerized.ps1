param(
  [switch]$SkipDependencyInstall,
  [switch]$SkipSeed
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Write-Step {
  param([string]$Message)
  Write-Host ""
  Write-Host "==> $Message" -ForegroundColor Cyan
}

function Write-Ok {
  param([string]$Message)
  Write-Host "OK: $Message" -ForegroundColor Green
}

function Write-WarnLine {
  param([string]$Message)
  Write-Host "ATENCAO: $Message" -ForegroundColor Yellow
}

function Assert-Command {
  param(
    [string]$CommandName,
    [string]$HelpMessage
  )

  if (-not (Get-Command $CommandName -ErrorAction SilentlyContinue)) {
    throw "$CommandName nao encontrado. $HelpMessage"
  }
}

function Update-EnvValue {
  param(
    [string]$FilePath,
    [string]$Key,
    [string]$Value
  )

  $content = Get-Content $FilePath -Raw
  $pattern = "(?m)^" + [regex]::Escape($Key) + "=.*$"
  $replacement = "$Key=$Value"

  if ($content -match $pattern) {
    $content = [regex]::Replace($content, $pattern, $replacement)
  } else {
    if (-not $content.EndsWith("`r`n") -and -not $content.EndsWith("`n")) {
      $content += [Environment]::NewLine
    }
    $content += $replacement + [Environment]::NewLine
  }

  Set-Content -Path $FilePath -Value $content
}

function Get-EnvValue {
  param(
    [string]$FilePath,
    [string]$Key
  )

  $match = Select-String -Path $FilePath -Pattern ("^" + [regex]::Escape($Key) + "=(.*)$")
  if (-not $match) {
    return ""
  }

  return $match.Matches[0].Groups[1].Value.Trim()
}

function New-RandomToken {
  param([int]$Bytes = 32)
  $buffer = New-Object byte[] $Bytes
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($buffer)
  $rng.Dispose()
  return ([System.BitConverter]::ToString($buffer).Replace("-", "").ToLowerInvariant())
}

function Wait-ForHealth {
  param(
    [string]$Url,
    [int]$Attempts = 40,
    [int]$DelaySeconds = 3
  )

  for ($attempt = 1; $attempt -le $Attempts; $attempt++) {
    try {
      $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5
      if ($response.StatusCode -eq 200) {
        return $true
      }
    } catch {
      Start-Sleep -Seconds $DelaySeconds
    }
  }

  return $false
}

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

Write-Step "Validando pre-requisitos"
Assert-Command -CommandName "docker" -HelpMessage "Instale o Docker Desktop e abra o aplicativo antes de continuar."
Assert-Command -CommandName "node" -HelpMessage "Instale o Node.js 22 ou superior."
Assert-Command -CommandName "npm" -HelpMessage "Instale o npm junto com o Node.js."

docker info | Out-Null
docker compose version | Out-Null
node --version | Out-Null
npm --version | Out-Null
Write-Ok "Docker, Node e npm encontrados"

$envDockerPath = Join-Path $repoRoot ".env.docker"
$envDockerExamplePath = Join-Path $repoRoot ".env.docker.example"

Write-Step "Preparando arquivo .env.docker"
if (-not (Test-Path $envDockerPath)) {
  Copy-Item $envDockerExamplePath $envDockerPath
  Write-Ok ".env.docker criado a partir de .env.docker.example"
} else {
  Write-Ok ".env.docker ja existe; mantendo configuracao atual"
}

$currentJwtSecret = Get-EnvValue -FilePath $envDockerPath -Key "JWT_SECRET"
if ($currentJwtSecret -eq "change-this-secret-for-docker") {
  $newJwtSecret = New-RandomToken -Bytes 48
  Update-EnvValue -FilePath $envDockerPath -Key "JWT_SECRET" -Value $newJwtSecret
  Write-Ok "JWT_SECRET gerado automaticamente"
}

$currentSeedPassword = Get-EnvValue -FilePath $envDockerPath -Key "SEED_ADMIN_PASSWORD"
$generatedSeedPassword = $null
if ($currentSeedPassword -eq "change-this-seed-password") {
  $generatedSeedPassword = "Adm@" + (Get-Random -Minimum 100000 -Maximum 999999)
  Update-EnvValue -FilePath $envDockerPath -Key "SEED_ADMIN_PASSWORD" -Value $generatedSeedPassword
  Write-Ok "SEED_ADMIN_PASSWORD gerada automaticamente"
}

$mailHost = Get-EnvValue -FilePath $envDockerPath -Key "SMTP_HOST"
if ($mailHost -eq "smtp.example.com") {
  Write-WarnLine "SMTP ainda esta com valor de exemplo. Recuperacao de senha por e-mail nao funcionara ate essa configuracao ser ajustada."
}

if (-not $SkipDependencyInstall) {
  Write-Step "Instalando dependencias locais"
  Set-Location (Join-Path $repoRoot "api")
  npm install
  Set-Location (Join-Path $repoRoot "web")
  npm install
  Set-Location $repoRoot
  Write-Ok "Dependencias de api e web instaladas"
} else {
  Write-WarnLine "Instalacao de dependencias locais pulada por parametro"
}

Write-Step "Subindo PostgreSQL, MinIO e API com Docker Compose"
docker compose up --build -d
Write-Ok "Containers iniciados"

Write-Step "Aguardando a API responder em http://localhost:3000/health"
if (-not (Wait-ForHealth -Url "http://localhost:3000/health")) {
  Write-WarnLine "A API nao respondeu no tempo esperado. Verifique com: docker compose logs api --tail=100"
  throw "Nao foi possivel confirmar a saude da API."
}
Write-Ok "API respondeu com sucesso"

if (-not $SkipSeed) {
  Write-Step "Executando seed inicial"
  docker compose exec api sh -lc "npm run seed"
  Write-Ok "Seed inicial concluido"
} else {
  Write-WarnLine "Seed inicial pulado por parametro"
}

$seedAdminEmail = Get-EnvValue -FilePath $envDockerPath -Key "SEED_ADMIN_EMAIL"
$seedAdminPassword = Get-EnvValue -FilePath $envDockerPath -Key "SEED_ADMIN_PASSWORD"

Write-Step "Ambiente pronto"
Write-Host "API: http://localhost:3000" -ForegroundColor Green
Write-Host "Health: http://localhost:3000/health" -ForegroundColor Green
Write-Host "MinIO Console: http://localhost:9001" -ForegroundColor Green
Write-Host "Frontend local: http://localhost:5173" -ForegroundColor Green
Write-Host ""
Write-Host "Credenciais administrativas iniciais:" -ForegroundColor Cyan
Write-Host "E-mail: $seedAdminEmail"
Write-Host "Senha: $seedAdminPassword"

if ($generatedSeedPassword) {
  Write-WarnLine "A senha acima foi gerada automaticamente e gravada no .env.docker local. Guarde-a em local seguro."
}

Write-Host ""
Write-Host "Para subir o frontend localmente, em outro terminal:" -ForegroundColor Cyan
Write-Host "cd web"
Write-Host "npm run dev"
Write-Host ""
Write-Host "Se quiser expor o frontend na rede local:" -ForegroundColor Cyan
Write-Host "cd web"
Write-Host "npm run dev -- --host 0.0.0.0 --port 5173"
