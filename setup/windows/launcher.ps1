param(
    [bool]$NoAutoConfig = $false,
    [string]$ProjectDir = "F:\ignacio\Desktop\PROYECTOS\cursor-deepseek",
    [int]$TunnelWaitSeconds = 90
)

# ============================================================
# Launcher: cursor-deepseek proxy + tunnel + configuracion Cursor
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

function Start-TunnelAndGetUrl {
    param([int]$WaitSeconds = 30)
    
    Write-Log "Iniciando localtunnel..." -Color Cyan
    Set-Location $ProjectDir

    # Buscar npx.exe
    $npxCmd = Get-Command "npx.cmd" -ErrorAction SilentlyContinue
    if (-not $npxCmd) {
        $npxCmd = Get-Command "npx" -ErrorAction SilentlyContinue
    }
    if (-not $npxCmd) {
        $commonPaths = @(
            "${env:APPDATA}\npm\npx.cmd",
            "${env:ProgramFiles}\nodejs\npx.cmd",
            "${env:ProgramFiles(x86)}\nodejs\npx.cmd"
        )
        foreach ($p in $commonPaths) {
            if (Test-Path $p) { $npxCmd = Get-Command $p; break }
        }
    }
    if (-not $npxCmd) {
        Write-Log "npx/node no encontrado. Instala Node.js primero." -Color Red
        return $null
    }
    $npxPath = $npxCmd.Source
    Write-Log "Usando: $npxPath" -Color DarkYellow

    # Archivo de log y archivo para la URL
    $logFile = "$env:TEMP\cursor-deepseek-tunnel.log"
    Remove-Item $logFile -ErrorAction SilentlyContinue

    # Ejecutar npx directamente (evita romper rutas con espacios como C:\Program Files\...).
    $tunnelProcess = Start-Process -WindowStyle Minimized -FilePath $npxPath `
        -ArgumentList @('--yes', 'localtunnel', '--port', '9000') `
        -WorkingDirectory $ProjectDir `
        -RedirectStandardOutput $logFile `
        -RedirectStandardError "${logFile}.err" `
        -PassThru

    # Hacer polling al archivo de log
    $tunnelUrl = $null
    $elapsed = 0
    Write-Log "Esperando URL del tunnel (hasta ${WaitSeconds}s)..." -Color Yellow

    while ($elapsed -lt $WaitSeconds) {
        Start-Sleep -Seconds 1
        $elapsed++
        
        if (Test-Path $logFile) {
            $content = Get-Content $logFile -Raw -ErrorAction SilentlyContinue
            if (-not $content -and (Test-Path "${logFile}.err")) {
                $content = Get-Content "${logFile}.err" -Raw -ErrorAction SilentlyContinue
            }
            if ($content) {
                # localtunnel: "your url is: https://xxx.loca.lt"
                if ($content -match 'your url is:?\s*(https?://[^\s]+)') {
                    $tunnelUrl = $matches[1].Trim()
                    break
                }
                # Cualquier https://xxx.loca.lt
                if ($content -match '(https?://[a-z0-9-]+\.loca\.lt)') {
                    $tunnelUrl = $matches[1].Trim()
                    break
                }
                # ngrok
                if ($content -match '(https?://[a-z0-9-]+\.ngrok[^\s]*)') {
                    $tunnelUrl = $matches[1].Trim()
                    break
                }
            }
        }
        if ($elapsed % 2 -eq 0) {
            Write-Log "  esperando... ${elapsed}s" -Color DarkYellow
        }
        
        # Cada 10s mostrar lo ultimo del log
        if ($elapsed % 10 -eq 0) {
            $lines = @()
            if (Test-Path $logFile) {
                $lines += Get-Content $logFile -Tail 3 -ErrorAction SilentlyContinue
            }
            if (Test-Path "${logFile}.err") {
                $lines += Get-Content "${logFile}.err" -Tail 3 -ErrorAction SilentlyContinue
            }
            if ($lines) {
                Write-Log "  ultimo output: $($lines -join ' | ')" -Color DarkGray
            }
        }
    }

    if ($tunnelUrl) {
        $tunnelUrl = $tunnelUrl.TrimEnd('/')
        Write-Log "Tunnel activo: $tunnelUrl" -Color Green
        return @{Url = $tunnelUrl; Process = $tunnelProcess; LogFile = $logFile}
    } else {
        Write-Log "No se pudo obtener la URL en ${WaitSeconds}s." -Color Red
        if ($tunnelProcess -and $tunnelProcess.HasExited) {
            Write-Log "El proceso de tunnel termino con codigo $($tunnelProcess.ExitCode)." -Color Yellow
        }
        if (Test-Path $logFile) {
            $content = Get-Content $logFile -Raw -ErrorAction SilentlyContinue
            if ($content) {
                Write-Log "Ultimas lineas del log:" -Color Yellow
                Get-Content $logFile -Tail 10 | ForEach-Object { Write-Host "  $_" -ForegroundColor Gray }
            } else {
                Write-Log "El archivo de log esta vacio." -Color Yellow
                Write-Log "Posible causa: firewall bloqueando npm/npx." -Color Yellow
            }
        }
        Write-Log "" -Color White
        Write-Log "Alternativa manual:" -Color Cyan
        Write-Log "  1. Abri Git Bash" -Color White
        Write-Log "  2. cd F:/ignacio/Desktop/PROYECTOS/cursor-deepseek" -Color White
        Write-Log "  3. ./start-tunnel.sh" -Color White
        Write-Log "  4. Copia la URL https://xxx.loca.lt y pega en Cursor como:" -Color White
        Write-Log '     Settings - Models - Override OpenAI Base URL: https://xxx.loca.lt/v1' -Color Yellow
        return $null
    }
}

function Set-CursorOverrideUrl {
    param([string]$Url)
    
    $fullUrl = "$Url/v1"
    Write-Log "Configurando Cursor: $fullUrl" -Color Cyan
    
    # === METODO 1: settings.json ===
    $cursorSettings = "$env:APPDATA\Cursor\User\settings.json"
    $knownKeys = @(
        "chatgpt.baseUrl",
        "cursor.chatgpt.baseUrl",
        "ai.openAiBaseUrl"
    )
    
    if (Test-Path $cursorSettings) {
        try {
            # Leer y limpiar comentarios JSON (// y /* */) que VSCode/Cursor permiten pero JSON no
            $rawJson = Get-Content $cursorSettings -Raw -Encoding UTF8
            $cleanJson = Remove-JsonComments -json $rawJson
            
            $settings = $cleanJson | ConvertFrom-Json
            $modified = $false
            
            # Intentar cada key conocida
            foreach ($key in $knownKeys) {
                if ($settings.PSObject.Properties.Name -contains $key) {
                    $settings.$key = $fullUrl
                    $modified = $true
                    Write-Log "Actualizado $key en settings.json" -Color Green
                }
            }
            
            # Si ninguna key existe, agregar la mas comun
            if (-not $modified) {
                $settings | Add-Member -NotePropertyName $knownKeys[0] -NotePropertyValue $fullUrl -Force
                Write-Log "Agregado $($knownKeys[0]) a settings.json" -Color Green
            }
            
            # Serializar y guardar (sin comentarios, Cursor los soporta pero no los necesitamos)
            $settings | ConvertTo-Json -Depth 10 | Set-Content $cursorSettings -Encoding UTF8
            Write-Log "settings.json actualizado." -Color Green
        } catch {
            Write-Log "Error escribiendo settings.json: $_" -Color Yellow
            Write-Log "Usando metodo alternativo..." -Color Yellow
        }
    }
    
    # === METODO 2: SQLite (state.vscdb) si fallo el anterior ===
    # NOTA: Requiere System.Data.SQLite o sqlite3.exe
    $stateDb = "$env:APPDATA\Cursor\User\globalStorage\state.vscdb"
    
    # === METODO 3: Fallback universal ===
    $fullUrl | Set-Clipboard
    Write-Log ""
    Write-Log "============================================" -Color Cyan
    Write-Log "  URL copiada al CLIPBOARD" -Color Green
    Write-Log "  Pegala en Cursor como:" -Color White
    Write-Log '  Settings - Models - Override OpenAI Base URL' -Color White
    Write-Log "  URL: $fullUrl" -Color Yellow
    Write-Log "============================================" -Color Cyan
    
    return $fullUrl
}

# Helper: elimina comentarios JSON (// y /* */) que no son JSON valido
function Remove-JsonComments {
    param([string]$json)
    
    if (-not $json) { return $json }
    
    # Eliminar comentarios de una linea: //
    $json = [regex]::Replace($json, '(?<=[^:])\s*//.*$', '', [System.Text.RegularExpressions.RegexOptions]::Multiline)
    # Eliminar comentarios de una linea al inicio de linea
    $json = [regex]::Replace($json, '^\s*//.*$', '', [System.Text.RegularExpressions.RegexOptions]::Multiline)
    # Eliminar comentarios bloque: /* ... */
    $json = [regex]::Replace($json, '/\*.*?\*/', '', [System.Text.RegularExpressions.RegexOptions]::Singleline)
    
    return $json.Trim()
}

# ============================================================
# MAIN
# ============================================================
Clear-Host

# Auto-unblock this script (removes "downloaded from Internet" marker)
$scriptPath = $MyInvocation.MyCommand.Path
if ($scriptPath -and (Test-Path $scriptPath)) {
    try { Unblock-File -Path $scriptPath -ErrorAction SilentlyContinue } catch {}
}

Write-Log "========================================" -Color Cyan
Write-Log "  cursor-deepseek LAUNCHER" -Color Cyan
Write-Log "========================================" -Color Cyan
Write-Log ""

# 1. Verificar Docker
if (-not (Ensure-DockerDesktop)) {
    pause
    exit 1
}

# 2. Iniciar proxy
$proxyOk = Start-Proxy
if (-not $proxyOk) {
    pause
    exit 1
}

Write-Log ""
Write-Log "Proxy local disponible en: http://127.0.0.1:9000/v1" -Color Green
Write-Log "(Usa esta URL en Cursor si no necesitas acceso remoto)" -Color DarkGray
Write-Log ""

# 3. Iniciar tunnel y capturar URL (no fatal si falla)
$tunnelResult = Start-TunnelAndGetUrl -WaitSeconds $TunnelWaitSeconds

if ($tunnelResult) {
    # 4. Configurar Cursor con URL del tunnel
    if (-not $NoAutoConfig) {
        Set-CursorOverrideUrl -Url $tunnelResult.Url
    } else {
        $fullUrl = "$($tunnelResult.Url)/v1"
        $fullUrl | Set-Clipboard
        Write-Log "URL copiada al clipboard: $fullUrl" -Color Green
    }
    Write-Log ""
    Write-Log "Todo listo!" -Color Green
    Write-Log "Proxy:     http://127.0.0.1:9000" -Color DarkYellow
    Write-Log "Tunnel:    $($tunnelResult.Url)" -Color DarkYellow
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
    Write-Log "  Pega esa URL en Cursor:" -Color White
    Write-Log '  Settings - Models - Override OpenAI Base URL' -Color White
    Write-Log "============================================" -Color Yellow
    "http://127.0.0.1:9000/v1" | Set-Clipboard
    Write-Log "  (URL local copiada al clipboard)" -Color Green
}

Write-Log ""
Write-Log "Para detener el proxy: docker rm -f cursor-deepseek" -Color DarkGray
Write-Log "Presiona Ctrl+C para cerrar esta ventana" -Color DarkGray

# Loop de monitoreo: mantiene la ventana abierta y reintenta tunnel si se cayo
$tunnelProcess = if ($tunnelResult) { $tunnelResult.Process } else { $null }
$retryInterval = 120   # segundos entre reintentos de tunnel
$lastTunnelCheck = [DateTime]::Now

while ($true) {
    Start-Sleep -Seconds 10

    # Verificar proxy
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

    # Reintentar tunnel si: no hay tunnel activo Y ha pasado el intervalo
    $tunnelDead = (-not $tunnelProcess) -or ($tunnelProcess -and $tunnelProcess.HasExited)
    $elapsed = ([DateTime]::Now - $lastTunnelCheck).TotalSeconds

    if ($tunnelDead -and $elapsed -ge $retryInterval) {
        Write-Log "Reintentando tunnel..." -Color Yellow
        $lastTunnelCheck = [DateTime]::Now
        $newTunnel = Start-TunnelAndGetUrl -WaitSeconds 60
        if ($newTunnel) {
            $tunnelProcess = $newTunnel.Process
            Write-Log "Tunnel recuperado: $($newTunnel.Url)/v1" -Color Green
            if (-not $NoAutoConfig) {
                Set-CursorOverrideUrl -Url $newTunnel.Url
            } else {
                "$($newTunnel.Url)/v1" | Set-Clipboard
                Write-Log "Nueva URL copiada al clipboard." -Color Green
            }
        } else {
            Write-Log "Tunnel no disponible. Proxy local sigue en http://127.0.0.1:9000/v1" -Color Yellow
        }
    }
}