param(
    [int]$Port = 9000
)

$ErrorActionPreference = "Stop"

function Write-Log {
    param([string]$Message)
    $ts = Get-Date -Format "HH:mm:ss"
    Write-Host "[$ts] $Message"
}

Write-Log "Verificando proxy local en http://127.0.0.1:$Port ..."
try {
    $null = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 3
    Write-Log "Proxy local activo."
}
catch {
    Write-Log "Aviso: no responde el proxy en :$Port."
    Write-Log "Inicialo primero con: ./start-proxy.sh"
    exit 1
}

$ngrok = Get-Command ngrok -ErrorAction SilentlyContinue
if ($ngrok) {
    Write-Log "ngrok detectado. Abriendo tunel en puerto $Port..."
    Write-Log "Cuando veas la URL HTTPS, usala en Cursor como: https://TU-URL/v1"
    & ngrok http $Port
    exit $LASTEXITCODE
}

$npx = Get-Command npx -ErrorAction SilentlyContinue
if (-not $npx) {
    Write-Log "Error: npx no esta instalado."
    Write-Log "Instala Node.js desde https://nodejs.org para usar localtunnel."
    exit 1
}

Write-Log "ngrok no instalado. Usando localtunnel (npx)..."
Write-Log "Nota: la primera vez puede tardar 30-120s sin imprimir nada."
Write-Log "Si tarda demasiado, revisa firewall/VPN/proxy corporativo."
Write-Log "Cuando aparezca 'your url is: https://...': en Cursor usa https://ESA-URL/v1"

& npx --yes localtunnel --port $Port
exit $LASTEXITCODE
