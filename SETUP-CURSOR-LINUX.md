# cursor-deepseek + Cursor BYOK en Linux (Ubuntu 24.04)

Contraparte Linux de `SETUP-CURSOR-ES.md` (que quedó como bitácora Windows).

> **Instalacion rapida**: `./setup/linux/install.sh` + `./setup/linux/cursor-inject-openai-key-from-env.sh` (Cursor cerrado).
> Guia completa: [`setup/linux/README.md`](setup/linux/README.md). Skill: `/setup-deepseek`.

Proxy local que adapta las peticiones de Cursor (Agent/Composer) al formato DeepSeek,
expuesto por un **named tunnel Cloudflare** con URL fija.

```
Cursor (BYOK, key sk-…)  →  https://deepseek.marascg.com.ar/v1  →  cloudflared  →  http://127.0.0.1:9000  →  proxy Docker  →  DeepSeek / OpenRouter (visión)
```

## Piezas y dónde viven

| Pieza | Ruta / comando | Estado |
|-------|----------------|--------|
| Proxy Docker | `~/Proyectos/cursor-deepseek/start-proxy.sh` (manual) o servicio `cursor-deepseek-proxy.service` | image `cursor-deepseek`, puerto `:9000` |
| Túnel Cloudflare named | `~/Proyectos/cursor-deepseek/start-tunnel-named.sh` (manual) o servicio `cursor-deepseek-tunnel.service` | `https://deepseek.marascg.com.ar` |
| Config túnel | `~/.cloudflared/config.yml` + credenciales `~/.cloudflared/<UUID>.json` | tunnel UUID `2f739678-…` |
| Key BYOK | `~/Proyectos/cursor-deepseek/setup/linux/cursor-inject-openai-key-from-env.sh` | Cursor **cerrado**, escribe secret cifrado en `state.vscdb` |
| Diagnóstico | `~/Proyectos/cursor-deepseek/debug-cursor.sh` (+ `--watch`) | 4 capas: proxy → túnel → config → tráfico |
| Control servicios | `~/Proyectos/cursor-deepseek/tools/cursor-deepseek-ctl.sh` | `up|down|status|logs|watch|smoke|setup` |

`~/proyectos` es un **symlink** a `~/Proyectos` (renombrado 2026-08-10 para unificar
mayúsculas estilo Documentos/Descargas). Todos los scripts que apuntaban a `~/proyectos`
siguen resolviendo.

## El problema del secret en Linux (por qué el toggle no prende)

La saga documentada en `## evolucion` de este archivo y en `~/linux-migration/EVOLUCION-LINUX.md`.
Resumen ejecutivo:

1. En **Windows**, el secret `secret://cursorAuth/openAIKey` vive **cifrado** dentro de
   `state.vscdb` (Electron safe storage, ~263 bytes, JSON `{"type":"Buffer","data":[...]}`).
   Por eso el campo OpenAI API Key en Settings → Models funciona.
2. En **Linux** ese secret **no existe por defecto** y el campo de la UI **no toma foco**
   (no aparece el cursor titilando). Es un bug de la build Linux de Cursor, no un error de config.
3. Intentos que **fallan**:
   - Escribir el secret en **texto plano** → Cursor lo **borra** al arrancar (vuelve a `None`).
   - Guardar la key en **GNOME Keyring / Secret Service** (labels `Cursor Safe Storage`, etc.)
     → queda 3/3 OK pero BYOK **no lee esos labels**. La key sigue `None` y cero POST al proxy.
4. Lo que **funciona**: con `"password-store": "basic"` en `argv.json`, Cursor usa
   **OSCrypt estilo Chrome** (clave PBKDF2 "peanuts", salt "saltysalt", AES-128-CBC, prefijo `v10`).
   El secret hay que escribirlo **cifrado en ese formato** como `{"type":"Buffer","data":[...]}`.

### Aplicar el inject (cuando la key se pierde)

Requisito **indispensable**: Cursor completamente cerrado (`File → Exit`).

```bash
~/linux-migration/cursor-inject-openai-key-from-env.sh
```

Qué hace:

| Paso | Resultado esperado |
|------|--------------------|
| Lee `DEEPSEEK_API_KEY` de `~/Proyectos/cursor-deepseek/.env` | `sk-…(35 chars) OK` |
| Pone `password-store=basic` en `~/.config/Cursor/argv.json` | backup `argv.json.bak-*` |
| `useOpenAIKey: False → True` + `openAIBaseUrl` correcto | backup `state.vscdb.bak-keyinject-*` |
| Escribe el secret **cifrado** (`peanuts`) como Buffer JSON | `secret://… prefix='{"type"'` |
| Auto-verifica encrypt/decrypt roundtrip | `DB_OK (encrypted)` |
| Respaldo en GNOME Keyring (3 labels) | `keyring: 3/3 OK` (no lo usa BYOK, es respaldo) |

Luego: reabrir Cursor → **chat nuevo** → `ds-flash` (o `ds-pro`).

> Nota: `password-store=basic` deja el secret **en disco** (legible solo por tu user).
> Es el bypass aceptado del campo UI roto. El toggle en la UI puede mostrarse apagado
> aunque la key funcione: la **prueba de verdad** es el `POST` en logs del proxy, no el toggle.

## Servicios systemd (background, sin terminales)

En vez de levantar N terminales, todo corre como **user services** de systemd:

| Unidad | Qué corre |
|--------|-----------|
| `cursor-deepseek-proxy.service` | `docker run --rm --env-file .env …` en `:9000` (rebuild automático si cambió el Dockerfile) |
| `cursor-deepseek-tunnel.service` | `cloudflared tunnel run` (espera hasta 90s al proxy) |
| `cursor-deepseek.target` | Agrupa proxy + tunnel: levantar/bajar todo con un comando |
| `ollama.service` | `ollama serve` (opcional, autostart) |

Uso:

```bash
# setup (una vez, después de reiniciar o si agregaste unidades)
systemctl --user daemon-reload
systemctl --user enable cursor-deepseek-proxy.service cursor-deepseek-tunnel.service cursor-deepseek.target
systemctl --user enable --now cursor-deepseek.target

# día a día
cursor-deepseek-ctl.sh up        # o: systemctl --user start cursor-deepseek.target
cursor-deepseek-ctl.sh down
cursor-deepseek-ctl.sh status
cursor-deepseek-ctl.sh logs      # journalctl proxy+tunnel en vivo
cursor-deepseek-ctl.sh watch     # docker logs filtrando POST/GET
cursor-deepseek-ctl.sh smoke     # debug-cursor.sh completo
```

Detalles:

- Arrancan solos al iniciar sesión (GNOME activa `default.target` del usuario).
- Para que **no** arranquen solos: `systemctl --user disable cursor-deepseek.target`.
- Logs: `journalctl --user -u cursor-deepseek-proxy -f`.
- Docker necesita estar corriendo (grupo `docker`); si tu user no está en el grupo,
  `sudo usermod -aG docker $USER` y volvé a iniciar sesión.

## Prueba de verdad (siempre la misma)

```bash
docker logs -f cursor-deepseek | grep --line-buffered POST
```

- `POST /v1/chat/completions` → la request **sí** llegó a tu proxy DeepSeek. Ganamos.
- Respuesta sin POST → estás en **Cursor cloud** (first-party), no en DeepSeek.
  Incluso si el chat "anda" con `gpt-4o`: ese modelo es la trampa clásica (ver abajo).

## Troubleshooting rápido

| Síntoma | Causa / acción |
|---------|----------------|
| `gpt-4o` responde pero **cero POST** | Es Cursor cloud. BYOK no está activo: re-aplicar inject con Cursor cerrado y elegir `ds-flash` explícito en **chat nuevo** |
| Secret vuelve a `None` al reabrir | El inject se corrió con Cursor abierto (Cursor pisa la DB con memoria) o se escribió plaintext. Repetir con Cursor cerrado |
| `Model name is not valid: "ds-pro"` | Clásico con `useOpenAIKey=false`. Tras inject y reabrir, el toggle suele quedar ON en config (verificar `useOpenAIKey=True` en DB con `debug-cursor.sh`) |
| Toggle se apaga solo tras un error | Bug conocido post-update de Cursor. Re-aplicar inject |
| `401` en curl al túnel pero Cursor nada | Capas 1–3 OK = el corte es Cursor (modelo/key/chat cacheado). Ver `debug-cursor.sh` |
| 401 con `Missing or invalid Authorization header` en curl **a mano** | Esperado: es el proxy rechazando peticiones sin key. Infra OK |

Referencias: `SETUP-CURSOR-ES.md` (bitácora Windows + problemas históricos),
`~/linux-migration/EVOLUCION-LINUX.md` (diario de la migración).

## evolucion

- 2026-08-10: Creado este doc. Documentada la saga BYOK en Linux (campo sin foco,
  secret ausente, plaintext descartado, keyring no usado por BYOK, fix OSCrypt `peanuts` +
  `password-store=basic` → Buffer JSON cifrado). Agregados servicios systemd user
  (`proxy`, `tunnel`, `target`, `ollama`), script `tools/cursor-deepseek-ctl.sh`,
  launchers en `~/Applications` y bookmarks `Proyectos`/`Applications` en Files.
- 2026-08-10: Renombrado `~/proyectos` → `~/Proyectos` con symlink `proyectos → Proyectos`
  (todos los scripts que referencian `~/proyectos` siguen funcionando). Contenido viejo
  de `~/Applications` movido a `~/Proyectos/legacy/`.
- 2026-08-10: Empaquetado BYOK en `setup/linux/` (scripts adaptados, systemd units,
  desktop launcher, cloudflared template, install.sh). Rule `sdd-setup-onboarding`
  y skill `setup-deepseek` para onboarding automatico desde Cursor. Paquete `setup/windows/`
  con guia y referencias a launchers legacy. `docker-compose.yml` agregado.
- 2026-08-10: Documentado **patron SSH multi-cuenta** en `setup/ssh-multi-cuenta.md`.
  Rule `sdd-ssh-github.mdc` para diagnostico automatico de fallos de autenticacion git.
  Migracion de HTTPS a SSH aplicada en `cursor-deepseek`.
