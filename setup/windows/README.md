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

## Launchers Windows

Rescatados de `Desktop/asd/cursor-deepseek/` (migración Windows → Linux, 2026-08-10).
Completán el paquete que había quedado vacío.

| Script | Qué hace |
|--------|----------|
| `launcher.bat` / `launcher.ps1` | Launcher general: levanta proxy + tunnel + configura Cursor (espera `TunnelWaitSeconds`). Doble clic en `.bat`; ejecuta el `.ps1` con `ExecutionPolicy Bypass` |
| `launcher2-cloudflare.bat` / `.ps1` | Variante para **quick tunnel** de Cloudflare |
| `launcher3-cloudflare-named.bat` / `.ps1` | Variante para **named tunnel** (hostname propio, ej. `deepseek.marascg.com.ar`) |
| `crear-acceso-directo.ps1` | Crea el acceso directo `cursor-deepseek.lnk` en el Escritorio de Windows |
| `debug-cursor.sh` | Script de diagnóstico (Git Bash): revisa proxy, tunnel y config de Cursor |

### Flujo típico

1. Preparar `.env` con la `DEEPSEEK_API_KEY` (ver "Instalacion rapida" arriba).
2. Crear el acceso directo: `powershell -ExecutionPolicy Bypass -File crear-acceso-directo.ps1`.
   Si usás named tunnel, ajustá `targetPath`/`WorkingDirectory` del `.ps1` a tu layout real.
3. Doble clic en `cursor-deepseek.lnk` (o corré `launcher.bat` / el `.bat` de la variante que uses).
4. En Cursor: Settings → Models → toggle OpenAI API Key ON + key del `.env` + Base URL + custom models.
5. Verificación real: `docker logs -f cursor-deepseek` y ver `POST /v1/chat/completions`.

> Ojo: los `.ps1` traen `$ProjectDir` con paths Windows del momento (ej. `F:\ignacio\Desktop\...`
> o `C:\Users\mercel\Desktop\asd\...`). Ajustalos a dónde vivan en TU Windows actual.

## Documentacion completa

La bitacora historica esta en `SETUP-CURSOR-ES.md` (raiz del repo). Incluye:
- Saga del modelo `gpt-4o` / `o3` como alias (y por que a veces hay que usarlos)
- Historia del secret en Windows vs Linux
- Troubleshooting detallado post-update de Cursor
- Cloudflare quick tunnel vs named tunnel vs ngrok vs localtunnel

## evolucion

- 2026-08-10: Paquete Windows creado como parte del empaquetado BYOK. Referencia a launchers legacy.
- 2026-08-10: Launchers Windows rescatados de `Desktop/asd/cursor-deepseek/` y copiados a este directorio (`launcher.ps1/.bat`, `launcher2-cloudflare.ps1/.bat`, `launcher3-cloudflare-named.ps1/.bat`, `crear-acceso-directo.ps1`, `debug-cursor.sh`). README actualizado con tabla de scripts y flujo. Cierre de la migración (REVISION-MIGRACION-2026-08-10).
