# Cursor DeepSeek BYOK — Setup Windows

Configuracion completa para usar Cursor con tu proxy DeepSeek via Cloudflare named tunnel en Windows.

## Requisitos

- Docker Desktop corriendo
- cloudflared en PATH (instalado via `winget install Cloudflare.cloudflared`)
- Cursor instalado
- Git Bash (para los scripts `.sh`)
- Dominio propio gestionado en Cloudflare con named tunnel ya creado

## Instalacion rapida

### 1. Crear .env

Desde la raiz del repo, en Git Bash:

```bash
cp .env.example .env
# Edita .env y pone tu DEEPSEEK_API_KEY=sk-...
```

### 2. Levantar el proxy

```bash
./start-proxy.sh
```

Deja esa terminal abierta. En otra terminal:

### 3. Levantar el tunnel

```bash
./start-tunnel-named.sh
```

O si usas PowerShell:

```powershell
.\start-tunnel.ps1
```

### 4. Configurar Cursor

En Cursor: Settings -> Models:

1. **OpenAI API Key**: toggle ON + pegar la misma `sk-...` del `.env`
2. **Override OpenAI Base URL**: `https://deepseek.marascg.com.ar/v1`
3. **Add Custom Model**: `ds-flash` (flash) y `ds-pro` (pro)
4. **Verify** -> deberia dar verde
5. Chat NUEVO -> elegir `ds-flash` -> mandar "hola"

## Cloudflare named tunnel

Si todavia no tenes el tunnel:

```powershell
cloudflared tunnel login
cloudflared tunnel create cursor-deepseek
cloudflared tunnel route dns cursor-deepseek deepseek.tudominio.com.ar
```

Config en `%USERPROFILE%\.cloudflared\config.yml`:

```yaml
tunnel: <UUID>
credentials-file: C:/Users/<TU_USUARIO>/.cloudflared/<UUID>.json

ingress:
  - hostname: deepseek.tudominio.com.ar
    service: http://localhost:9000
  - service: http_status:404
```

## Prueba de verdad

En Git Bash:

```bash
docker logs -f cursor-deepseek | grep --line-buffered POST
```

O en PowerShell:

```powershell
docker logs -f cursor-deepseek | Select-String POST
```

Manda "hola" en Cursor con `ds-flash`. Si ves `POST /v1/chat/completions`, todo OK.

## Troubleshooting

| Sintoma | Accion |
|---------|--------|
| `Model name is not valid` | Toggle OpenAI API Key **ON** + Verify. Si persiste, usa `ds-flash` como custom model |
| `401 Missing Authorization header` | La key en Cursor debe ser identica a `DEEPSEEK_API_KEY` del `.env` |
| Override ON pero chat no llega al proxy | Revisa `docker logs cursor-deepseek`: si no hay POST, Cursor corto antes (modelo invalido o key OFF) |
| `gpt-4o` responde pero cero POST | Es Cursor cloud first-party. BYOK no esta activo. Elegi `ds-flash` en chat nuevo |
| Toggle se apaga solo tras un error | Bug conocido post-update. Reactivalo manualmente |
| Cloudflared "tunnel not found" | Verifica `config.yml` en `%USERPROFILE%\.cloudflared\` |

## Launchers (pendientes de rescatar de Windows)

Historicamente existieron `launcher.bat`, `launcher2-cloudflare.bat`, `launcher3-cloudflare-named.bat`.
Si los rescatas del backup de Windows, agregalos a este directorio.

## Documentacion completa

La bitacora historica esta en `SETUP-CURSOR-ES.md` (raiz del repo). Incluye:
- Saga del modelo `gpt-4o` / `o3` como alias (y por que a veces hay que usarlos)
- Historia del secret en Windows vs Linux
- Troubleshooting detallado post-update de Cursor
- Cloudflare quick tunnel vs named tunnel vs ngrok vs localtunnel

## evolucion

- 2026-08-10: Paquete Windows creado como parte del empaquetado BYOK. Referencia a launchers legacy.
