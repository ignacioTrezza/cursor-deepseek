# Cursor DeepSeek BYOK — Setup Linux (Ubuntu 24.04)

Configuracion completa para usar Cursor con tu proxy DeepSeek via Cloudflare named tunnel.

## Requisitos

- Docker y tu user en el grupo `docker`
- cloudflared (`~/.local/bin/cloudflared`, version 2026+)
- Cursor instalado
- Python 3 con `cryptography` (`pip install cryptography`)
- Dominio propio gestionado en Cloudflare con named tunnel ya creado

## Instalacion rapida

```bash
# Desde la raiz del repo:
chmod +x setup/linux/install.sh
./setup/linux/install.sh
```

Eso:

1. Copia las **systemd units** a `~/.config/systemd/user/`
2. Hace `daemon-reload`
3. Habilita los servicios (arrancan solos al iniciar sesion)
4. Instala el **launcher .desktop** en `~/.local/share/applications/`
5. Crea symlink `~/proyectos -> Proyectos` si no existe

## Configurar la API key (BYOK)

Requiere **Cursor completamente cerrado** (File -> Exit).

```bash
./setup/linux/cursor-inject-openai-key-from-env.sh
```

Que hace:

| Paso | Resultado |
|------|-----------|
| Lee `DEEPSEEK_API_KEY` del `.env` del repo | `sk-...(35 chars) OK` |
| Pone `password-store=basic` en `argv.json` | backup `.bak` |
| `useOpenAIKey: True` + `openAIBaseUrl` correcto | backup `state.vscdb.bak-keyinject-*` |
| Escribe el secret **cifrado** (OSCrypt Chrome "peanuts") como Buffer JSON | `secret://... prefix='{"type"'` |
| Auto-verifica encrypt/decrypt | `DB_OK (encrypted)` |
| Respaldo en GNOME Keyring | `keyring: 3/3 OK` |

Luego: reabrir Cursor -> **chat nuevo** -> `ds-flash`.

## Cloudflare named tunnel

Tu `~/.cloudflared/config.yml` deberia verse asi (usa `setup/linux/cloudflared-config.yml.template` como base):

```yaml
tunnel: <UUID>
credentials-file: /home/<TU_USER>/.cloudflared/<UUID>.json

ingress:
  - hostname: deepseek.tudominio.com.ar
    service: http://localhost:9000
  - service: http_status:404
```

Si todavia no creaste el tunnel:

```bash
cloudflared tunnel login
cloudflared tunnel create cursor-deepseek
cloudflared tunnel route dns cursor-deepseek deepseek.tudominio.com.ar
```

## Servicios systemd

| Unidad | Que corre |
|--------|-----------|
| `cursor-deepseek-proxy.service` | `docker run` del proxy en `:9000` |
| `cursor-deepseek-tunnel.service` | `cloudflared tunnel run` |
| `cursor-deepseek.target` | Agrupa proxy + tunel |
| `ollama.service` | `ollama serve` (opcional) |

Control:

```bash
~/Proyectos/cursor-deepseek/tools/cursor-deepseek-ctl.sh up
~/Proyectos/cursor-deepseek/tools/cursor-deepseek-ctl.sh down
~/Proyectos/cursor-deepseek/tools/cursor-deepseek-ctl.sh status
~/Proyectos/cursor-deepseek/tools/cursor-deepseek-ctl.sh logs
~/Proyectos/cursor-deepseek/tools/cursor-deepseek-ctl.sh watch
```

## Launcher de escritorio

Despues de correr `install.sh`, apreta **Super** y escribi "DeepSeek".
Aparece un solo icono con menu derecho: Levantar, Apagar, Estado, Logs, etc.

Si no aparece, el `.desktop` vive en `~/.local/share/applications/Cursor-DeepSeek.desktop`.
Podes anclarlo al dock: click derecho -> Pin to Dash.

## Prueba de verdad

```bash
docker logs -f cursor-deepseek | grep --line-buffered POST
```

Manda un "hola" en Cursor con `ds-flash`. Si ves `POST /v1/chat/completions`, todo OK.
Si responde pero **cero POST**, estas en Cursor cloud, no en tu proxy.

## Troubleshooting

| Sintoma | Accion |
|---------|--------|
| `Model name is not valid` | Re-aplicar inject con Cursor cerrado |
| `401 Missing Authorization header` | La key en `.env` no coincide o el inject no escribio bien |
| Servicios no arrancan | `systemctl --user daemon-reload` + `systemctl --user enable cursor-deepseek.target` |
| `docker: permission denied` | `sudo usermod -aG docker $USER` + re-login |
| Campo de key no toma foco en Cursor | Es un bug de la build Linux. El inject lo resuelve (no uses la UI para pegar la key) |
| `gpt-4o` responde pero cero POST | Es Cursor cloud first-party. BYOK no esta activo. Elegi `ds-flash` en chat nuevo |

## La saga del secret (para entender, no para ejecutar)

En **Windows** el secret `secret://cursorAuth/openAIKey` vive cifrado dentro de `state.vscdb`
(Electron safe storage). El campo de la UI funciona.

En **Linux** ese secret no existe por defecto y el campo **no toma foco** (bug de la build).
Intentos fallidos:
- Escribir en texto plano -> Cursor lo borra al arrancar
- Guardar en GNOME Keyring (Secret Service) -> 3/3 OK pero BYOK no lee esos labels

Lo que funciona: `password-store=basic` en `argv.json` hace que Cursor use OSCrypt estilo Chrome
(clave PBKDF2 "peanuts", AES-128-CBC). El script `cursor-inject-openai-key-from-env.sh`
escribe el secret **cifrado** como Buffer JSON, que Cursor SI lee.

Detalle completo en `~/Proyectos/cursor-deepseek/SETUP-CURSOR-LINUX.md`.

## evolucion

- 2026-08-10: Paquete Linux creado como parte del empaquetado BYOK. Scripts adaptados desde
  `~/linux-migration/`, paths corregidos a `~/Proyectos/`, systemd units, desktop launcher,
  template cloudflared.
