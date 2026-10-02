# Cursor DeepSeek (BYOK)

Proxy local que adapta las peticiones de **Cursor** al formato de la API de **DeepSeek**,
expuesto mediante un **Cloudflare named tunnel**. *Bring Your Own Key*: usás tu propia
`DEEPSEEK_API_KEY`, sin intermediarios.

## Arquitectura

```
Cursor (modelos ds-flash / ds-pro)
   │  Base URL → https://deepseek.marascg.com.ar/v1
   ▼
Cloudflare named tunnel (deepseek.marascg.com.ar)
   │  ingress → localhost:9000
   ▼
Docker: cursor-deepseek-proxy  (mapModel + adaptación de payloads)
   │
   ▼
api.deepseek.com
```

- El proxy corre en `http://localhost:9000` vía Docker.
- El túnel es un servicio `cloudflared` con URL fija `https://deepseek.marascg.com.ar/v1`.
- En Cursor se usan los modelos `ds-flash` y `ds-pro` (alias neutros, mapeados en `mapModel`).

## Requisitos

- Docker (con tu usuario en el grupo `docker`)
- `cloudflared` 2026+
- Cursor instalado
- Python 3 con `cryptography` (para el inject de la key en Linux)
- Dominio propio en Cloudflare con named tunnel creado

## Instalación rápida (Linux)

```bash
# 1. Copia .env y poné tu key
cp .env.example .env      # DEEPSEEK_API_KEY=sk-...

# 2. Instalá services systemd, launcher y symlinks
chmod +x setup/linux/install.sh
./setup/linux/install.sh

# 3. Inyectá la key en Cursor (con Cursor CERRADO: File → Exit)
./setup/linux/cursor-inject-openai-key-from-env.sh
```

Después reabrí Cursor, abrí un **chat nuevo** y elegí `ds-flash`.

## Control de la stack

```bash
tools/cursor-deepseek-ctl.sh setup     # habilita y arranca todo (una vez)
tools/cursor-deepseek-ctl.sh up        # arranca proxy + túnel
tools/cursor-deepseek-ctl.sh down      # apaga ambos
tools/cursor-deepseek-ctl.sh restart   # reinicia
tools/cursor-deepseek-ctl.sh status    # estado de los servicios
tools/cursor-deepseek-ctl.sh logs      # journalctl en vivo
tools/cursor-deepseek-ctl.sh watch     # docker logs filtrando POST/GET
tools/cursor-deepseek-ctl.sh smoke     # diagnóstico completo
tools/cursor-deepseek-ctl.sh url       # imprime la Base URL que usa Cursor
tools/cursor-deepseek-ctl.sh models    # curl a /v1/models con la key del .env
```

Los servicios corren como **systemd user units**: `cursor-deepseek-proxy.service`,
`cursor-deepseek-tunnel.service` y `cursor-deepseek.target` (arrancan solos al iniciar sesión).

## Prueba de verdad

```bash
docker logs -f cursor-deepseek | grep --line-buffered POST
```

Mandá un "hola" en Cursor con `ds-flash`. Si ves `POST /v1/chat/completions`, todo OK.
Si responde pero **cero POST**, estás en Cursor cloud (first-party), no en tu proxy.

## Estructura

```
setup/
  README.md                  ← elegí tu plataforma acá
  linux/                     ← guía, install.sh, inject de key, systemd, launcher
  windows/                   ← launchers y guía Windows
  ssh-multi-cuenta.md        ← patrón SSH multi-cuenta de GitHub
tools/
  cursor-deepseek-ctl.sh     ← control de la stack (systemd + docker)
docker-compose.yml           ← alternativa a `docker run` manual
debug-cursor.sh              ← diagnóstico completo
SETUP-CURSOR-LINUX.md        ← bitácora completa Linux (saga del secret, systemd)
SETUP-CURSOR-ES.md           ← bitácora Windows + problemas históricos
```

## Notas

- **DeepSeek no es multimodal**: imágenes/vision no están soportadas por esta API.
- La latencia depende del túnel; con Cloudflare named tunnel ronda ~1.5s por request.
- Si `git push` falla con `Password authentication is not supported`, mirá
  [`setup/ssh-multi-cuenta.md`](setup/ssh-multi-cuenta.md).
