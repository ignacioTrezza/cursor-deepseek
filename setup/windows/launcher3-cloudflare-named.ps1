param(
    [bool]$NoAutoConfig = $false,
    [string]$ProjectDir = "F:\ignacio\Desktop\PROYECTOS\cursor-deepseek",
    [string]$TunnelName = "cursor-deepseek",
    [string]$Hostname = "deepseek.marascg.com.ar"
)

# ============================================================
# Launcher3: cursor-deepseek proxy + Cloudflare NAMED Tunnel
# ============================================================
# Diferencia con launcher2-cloudflare.ps1 (quick tunnel): usa un tunel con
# NOMBRE atado a la cuenta Cloudflare real del usuario, con hostname FIJO
# (deepseek.marascg.com.ar) en vez de una URL random *.trycloudflare.com.
#
# Requisitos previos (setup unico, ya hecho el 2026-07-31):
#   cloudflared tunnel login
#   cloudflared tunnel create cursor-deepseek
#   %USERPROFILE%\.cloudflared\config.yml  (tunnel + credentials-file + ingress)
#   cloudflared tunnel route dns cursor-deepseek deepseek.marascg.com.ar
#
# Si corres esto en otra PC/cuenta, hay que repetir ese setup primero.
# ============================================================

function Write-Log {
    param([string]$Message, [string]$Color = "White")
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] $Message" -ForegroundColor $Color
}

function Test-DockerRunning {
    try {
        $result = docker ps 2>&1 | Out-String
        return $LASTEXITCODE -eq 0
    } catch {
        return $false
    }
}

function Ensure-DockerDesktop {
    Write-Log "Verificando Docker..." -Color Cyan
    if (-not (Test-DockerRunning)) {
        Write-Log "Docker Desktop no esta corriendo. Intentando iniciar..." -Color Yellow
        $dockerPath = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
        if (-not (Test-Path $dockerPath)) {
            $dockerPath = "${env:ProgramFiles(x86)}\Docker\Docker\Docker Desktop.exe"
        }
        if (Test-Path $dockerPath) {
            Start-Process -FilePath $dockerPath
            Write-Log "Esperando que Docker inicie (hasta 60s)..." -Color Yellow
            $timeout = 60
            $elapsed = 0
            while ($elapsed -lt $timeout) {
                Start-Sleep -Seconds 3
                $elapsed += 3
                if (Test-DockerRunning) {
                    Write-Log "Docker Desktop listo!" -Color Green
                    return $true
                }
                Write-Log "  esperando... ${elapsed}s" -Color DarkYellow
            }
            Write-Log "Docker no respondio a tiempo. Abrilo manualmente." -Color Red
            return $false
        } else {
            Write-Log "Docker Desktop no encontrado. Instalalo primero." -Color Red
            return $false
        }
    }
    Write-Log "Docker esta corriendo." -Color Green
    return $true
}

function Start-Proxy {
    Write-Log "Iniciando proxy (Docker build + run)..." -Color Cyan
    Set-Location $ProjectDir

    # Build si no existe la imagen
    $imageExists = docker images -q cursor-deepseek 2>$null
    if (-not $imageExists) {
        Write-Log "Construyendo imagen Docker (primera vez, puede tardar)..." -Color Yellow
        $buildResult = docker build -t cursor-deepseek . 2>&1 | Out-String
        if ($LASTEXITCODE -ne 0) {
            Write-Log "Error en build: $buildResult" -Color Red
            return $false
        }
        Write-Log "Imagen construida." -Color Green
    } else {
        Write-Log "Imagen ya existe, rebuild para asegurar ultimos cambios..." -Color Yellow
        docker build -t cursor-deepseek . 2>&1 | Out-Null
    }

    # Matar container previo si existe
    docker rm -f cursor-deepseek 2>$null | Out-Null

    $envFile = Join-Path $ProjectDir ".env"

    # Iniciar container en modo DETACHED (-d) para que sobreviva al cierre del launcher.
    # SIN -v: Docker Desktop en WSL2 falla al montar rutas de unidades no-C: (F:, D:, etc.)
    # --env-file ya inyecta todas las variables; godotenv.Load() falla silenciosamente (warning solo).
    $containerId = docker run -d --restart unless-stopped -p 9000:9000 `
        --env-file "$envFile" `
        --name cursor-deepseek `
        cursor-deepseek 2>&1

    if ($LASTEXITCODE -ne 0) {
        Write-Log "Error al iniciar container: $containerId" -Color Red
        return $false
    }

    # Esperar a que el proxy responda
    Write-Log "Esperando que el proxy se inicie (hasta 45s)..." -Color Yellow
    $timeout = 45
    $elapsed = 0
    $proxyReady = $false
    while ($elapsed -lt $timeout) {
        Start-Sleep -Seconds 1
        $elapsed++
        try {
            $tcp = New-Object System.Net.Sockets.TcpClient
            $connect = $tcp.BeginConnect("127.0.0.1", 9000, $null, $null)
            $wait = $connect.AsyncWaitHandle.WaitOne(1000)
            if ($wait -and $tcp.Connected) {
                $tcp.EndConnect($connect)
                $tcp.Close()
                Write-Log "Proxy responde en puerto 9000" -Color Green
                $proxyReady = $true
                break
            }
            $tcp.Close()
        } catch {
            # aun no responde
        }
        if ($elapsed % 5 -eq 0) {
            Write-Log "  esperando... ${elapsed}s" -Color DarkYellow
        }
    }

    if ($proxyReady) {
        Write-Log "Proxy corriendo en http://127.0.0.1:9000" -Color Green
        return $true
    } else {
        Write-Log "Proxy no respondio en 45s. Revisando logs..." -Color Red
        $logs = docker logs cursor-deepseek 2>&1
        Write-Log "Logs del container:" -Color Yellow
        Write-Host $logs
        return $false
    }
}

function Find-Cloudflared {
    $cmd = Get-Command "cloudflared.exe" -ErrorAction SilentlyContinue
    if (-not $cmd) { $cmd = Get-Command "cloudflared" -ErrorAction SilentlyContinue }
    if ($cmd) { return $cmd.Source }

    $commonPaths = @(
        "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe",
        "${env:ProgramFiles}\cloudflared\cloudflared.exe"
    )
    foreach ($p in $commonPaths) {
        if (Test-Path $p) { return $p }
    }
    return $null
}

function Test-NamedTunnelSetup {
    param([string]$CloudflaredPath, [string]$TunnelName)

    $certPath = "$env:USERPROFILE\.cloudflared\cert.pem"
    $configPath = "$env:USERPROFILE\.cloudflared\config.yml"

    if (-not (Test-Path $certPath)) {
        Write-Log "Falta $certPath - corre 'cloudflared tunnel login' primero (setup unico)." -Color Red
        return $false
    }
    if (-not (Test-Path $configPath)) {
        Write-Log "Falta $configPath - falta el setup del named tunnel (ver SETUP-CURSOR-ES.md)." -Color Red
        return $false
    }

    $tunnelList = & $CloudflaredPath tunnel list 2>&1 | Out-String
    if ($tunnelList -notmatch [regex]::Escape($TunnelName)) {
        Write-Log "El tunnel '$TunnelName' no existe todavia en tu cuenta Cloudflare." -Color Red
        Write-Log "Corre: cloudflared tunnel create $TunnelName" -Color Yellow
        return $false
    }
    return $true
}

function Start-NamedTunnel {
    param([string]$TunnelName, [string]$Hostname)

    Write-Log "Iniciando Cloudflare Named Tunnel ($TunnelName -> $Hostname)..." -Color Cyan

    $cloudflaredPath = Find-Cloudflared
    if (-not $cloudflaredPath) {
        Write-Log "cloudflared no encontrado. Instalalo con:" -Color Red
        Write-Log "  winget install --id Cloudflare.cloudflared -e" -Color Yellow
        return $null
    }
    Write-Log "Usando: $cloudflaredPath" -Color DarkYellow

    if (-not (Test-NamedTunnelSetup -CloudflaredPath $cloudflaredPath -TunnelName $TunnelName)) {
        return $null
    }

    $logFile = "$env:TEMP\cursor-deepseek-cf-named.log"
    $errFile = "$env:TEMP\cursor-deepseek-cf-named.err.log"
    Remove-Item $logFile -ErrorAction SilentlyContinue
    Remove-Item $errFile -ErrorAction SilentlyContinue

    # Sin --config: cloudflared lee %USERPROFILE%\.cloudflared\config.yml automaticamente.
    # No pasar el nombre del tunel como argumento de "run" ignora el config; correcto asi.
    $tunnelProcess = Start-Process -WindowStyle Minimized -FilePath $cloudflaredPath `
        -ArgumentList @('tunnel', 'run') `
        -RedirectStandardOutput $logFile `
        -RedirectStandardError $errFile `
        -PassThru

    Write-Log "Esperando que el tunnel conecte (hasta 20s)..." -Color Yellow
    $elapsed = 0
    $connected = $false
    while ($elapsed -lt 20) {
        Start-Sleep -Seconds 1
        $elapsed++
        $content = ""
        if (Test-Path $errFile) { $content += Get-Content $errFile -Raw -ErrorAction SilentlyContinue }
        if ($content -match 'Registered tunnel connection') {
            $connected = $true
            break
        }
        if ($tunnelProcess.HasExited) { break }
    }

    if ($connected) {
        Write-Log "Tunnel conectado." -Color Green
        return @{Url = "https://$Hostname"; Process = $tunnelProcess; LogFile = $errFile}
    } else {
        Write-Log "El tunnel no confirmo conexion en 20s. Revisando log:" -Color Red
        if (Test-Path $errFile) {
            Get-Content $errFile -Tail 15 | ForEach-Object { Write-Host "  $_" -ForegroundColor Gray }
        }
        if ($tunnelProcess -and -not $tunnelProcess.HasExited) {
            # El proceso sigue corriendo aunque no confirmamos el log a tiempo; lo damos por bueno.
            Write-Log "El proceso sigue vivo, asumiendo que va a conectar." -Color Yellow
            return @{Url = "https://$Hostname"; Process = $tunnelProcess; LogFile = $errFile}
        }
        return $null
    }
}

function Set-CursorOverrideUrl {
    param([string]$Url)

    $fullUrl = "$Url/v1"
    Write-Log "Configurando Cursor: $fullUrl" -Color Cyan

    $cursorSettings = "$env:APPDATA\Cursor\User\settings.json"
    $knownKeys = @(
        "chatgpt.baseUrl",
        "cursor.chatgpt.baseUrl",
        "ai.openAiBaseUrl"
    )

    if (Test-Path $cursorSettings) {
        try {
            $rawJson = Get-Content $cursorSettings -Raw -Encoding UTF8
            $cleanJson = Remove-JsonComments -json $rawJson

            $settings = $cleanJson | ConvertFrom-Json
            $modified = $false

            foreach ($key in $knownKeys) {
                if ($settings.PSObject.Properties.Name -contains $key) {
                    if ($settings.$key -eq $fullUrl) {
                        Write-Log "$key ya esta en $fullUrl (sin cambios)." -Color DarkGray
                    } else {
                        $settings.$key = $fullUrl
                        $modified = $true
                        Write-Log "Actualizado $key en settings.json" -Color Green
                    }
                }
            }

            if (-not $modified -and -not ($settings.PSObject.Properties.Name -contains $knownKeys[0])) {
                $settings | Add-Member -NotePropertyName $knownKeys[0] -NotePropertyValue $fullUrl -Force
                $modified = $true
                Write-Log "Agregado $($knownKeys[0]) a settings.json" -Color Green
            }

            if ($modified) {
                $settings | ConvertTo-Json -Depth 10 | Set-Content $cursorSettings -Encoding UTF8
                Write-Log "settings.json actualizado." -Color Green
            }
        } catch {
            Write-Log "Error escribiendo settings.json: $_" -Color Yellow
            Write-Log "Usando metodo alternativo..." -Color Yellow
        }
    }

    $fullUrl | Set-Clipboard
    Write-Log ""
    Write-Log "============================================" -Color Cyan
    Write-Log "  URL copiada al CLIPBOARD (fija, no cambia)" -Color Green
    Write-Log "  Pegala en Cursor como:" -Color White
    Write-Log '  Settings - Models - Override OpenAI Base URL' -Color White
    Write-Log "  URL: $fullUrl" -Color Yellow
    Write-Log "============================================" -Color Cyan

    return $fullUrl
}

function Remove-JsonComments {
    param([string]$json)

    if (-not $json) { return $json }

    $json = [regex]::Replace($json, '(?<=[^:])\s*//.*$', '', [System.Text.RegularExpressions.RegexOptions]::Multiline)
    $json = [regex]::Replace($json, '^\s*//.*$', '', [System.Text.RegularExpressions.RegexOptions]::Multiline)
    $json = [regex]::Replace($json, '/\*.*?\*/', '', [System.Text.RegularExpressions.RegexOptions]::Singleline)

    return $json.Trim()
}

# ============================================================
# MAIN
# ============================================================
Clear-Host

$scriptPath = $MyInvocation.MyCommand.Path
if ($scriptPath -and (Test-Path $scriptPath)) {
    try { Unblock-File -Path $scriptPath -ErrorAction SilentlyContinue } catch {}
}

Write-Log "========================================" -Color Cyan
Write-Log "  cursor-deepseek LAUNCHER3 (Named Tunnel)" -Color Cyan
Write-Log "  Cloudflare Tunnel con cuenta + dominio propio" -Color Cyan
Write-Log "========================================" -Color Cyan
Write-Log ""

if (-not (Ensure-DockerDesktop)) {
    pause
    exit 1
}

$proxyOk = Start-Proxy
if (-not $proxyOk) {
    pause
    exit 1
}

Write-Log ""
Write-Log "Proxy local disponible en: http://127.0.0.1:9000/v1" -Color Green
Write-Log ""

$tunnelResult = Start-NamedTunnel -TunnelName $TunnelName -Hostname $Hostname

if ($tunnelResult) {
    if (-not $NoAutoConfig) {
        Set-CursorOverrideUrl -Url $tunnelResult.Url
    } else {
        $fullUrl = "$($tunnelResult.Url)/v1"
        $fullUrl | Set-Clipboard
        Write-Log "URL copiada al clipboard: $fullUrl" -Color Green
    }
    Write-Log ""
    Write-Log "Todo listo! (Cloudflare Named Tunnel)" -Color Green
    Write-Log "Proxy:     http://127.0.0.1:9000" -Color DarkYellow
    Write-Log "Tunnel:    $($tunnelResult.Url)  (FIJO - no cambia entre reinicios)" -Color DarkYellow
    Write-Log "Cursor:    $($tunnelResult.Url)/v1" -Color DarkYellow
    Write-Log ""
    Write-Log "Checklist Cursor (DeepSeek real = POST en docker logs):" -Color Cyan
    Write-Log "  1. OpenAI API Key ON (misma sk- que DEEPSEEK_API_KEY) + Verify" -Color White
    Write-Log "  2. Override Base URL = $($tunnelResult.Url)/v1" -Color White
    Write-Log '  3. Add Custom Model: ds-flash u ds-pro (NO o3: Cursor salta a Grok)' -Color Yellow
    Write-Log '  4. Chat NUEVO, elegi ds-pro/ds-flash - NO Auto/Grok/Composer' -Color White
    Write-Log '  Docs: F:\ignacio\Desktop\PROYECTOS\cursor-deepseek\SETUP-CURSOR-ES.md' -Color DarkGray
} else {
    Write-Log "" -Color White
    Write-Log "============================================" -Color Yellow
    Write-Log "  TUNNEL FALLO - proxy local disponible" -Color Yellow
    Write-Log "  URL local: http://127.0.0.1:9000/v1" -Color Cyan
    Write-Log "  Revisa el setup del named tunnel en SETUP-CURSOR-ES.md" -Color White
    Write-Log "============================================" -Color Yellow
    "http://127.0.0.1:9000/v1" | Set-Clipboard
}

Write-Log ""
Write-Log "Para detener el proxy: docker rm -f cursor-deepseek" -Color DarkGray
Write-Log "Para detener el tunnel: Stop-Process -Name cloudflared -Force" -Color DarkGray
Write-Log "Presiona Ctrl+C para cerrar esta ventana" -Color DarkGray

# Loop de monitoreo: mantiene la ventana abierta y reintenta si algo se cae
$tunnelProcess = if ($tunnelResult) { $tunnelResult.Process } else { $null }

while ($true) {
    Start-Sleep -Seconds 10

    $proxyAlive = $false
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $connect = $tcp.BeginConnect("127.0.0.1", 9000, $null, $null)
        $wait = $connect.AsyncWaitHandle.WaitOne(2000)
        if ($wait -and $tcp.Connected) {
            $tcp.EndConnect($connect)
            $proxyAlive = $true
        }
        $tcp.Close()
    } catch {}

    if (-not $proxyAlive) {
        Write-Log "Proxy no responde en :9000 - intentando reiniciar..." -Color Red
        $proxyOk = Start-Proxy
        if (-not $proxyOk) {
            Write-Log "No se pudo reiniciar el proxy. Revisalo manualmente." -Color Red
        }
    }

    $tunnelDead = (-not $tunnelProcess) -or ($tunnelProcess -and $tunnelProcess.HasExited)
    if ($tunnelDead) {
        Write-Log "Tunnel caido - reintentando..." -Color Yellow
        $newTunnel = Start-NamedTunnel -TunnelName $TunnelName -Hostname $Hostname
        if ($newTunnel) {
            $tunnelProcess = $newTunnel.Process
            Write-Log "Tunnel recuperado." -Color Green
        } else {
            Write-Log "Tunnel sigue caido. Proxy local sigue en http://127.0.0.1:9000/v1" -Color Yellow
        }
    }
}
