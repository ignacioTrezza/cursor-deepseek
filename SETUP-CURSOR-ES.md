# cursor-deepseek + Cursor (Windows)

Proxy local que adapta las peticiones de Cursor (Agent/Composer) al formato que espera DeepSeek.

## Requisitos

- Docker Desktop en ejecución
- API key de https://platform.deepseek.com (empieza con `sk-`)
- **Cursor Pro** (lo indica el proyecto upstream)
- Un túnel HTTPS público hacia el puerto **9000** (Cursor no usa bien `localhost` como base URL)

## Paso 1 — API key en `.env`

```bash
cd f:/ignacio/Desktop/PROYECTOS/cursor-deepseek
cp .env.example .env
```

Edita `.env` y pon tu clave:

```
DEEPSEEK_API_KEY=sk-tu-clave-real
```

## Paso 2 — Arrancar el proxy (Docker)

En Git Bash o PowerShell:

```bash
cd f:/ignacio/Desktop/PROYECTOS/cursor-deepseek
./start-proxy.sh
```

O manualmente:

```bash
docker build -t cursor-deepseek .
docker run --rm -p 9000:9000 --env-file .env --name cursor-deepseek cursor-deepseek
```

Comprueba que responde (en otra terminal):

```bash
curl -s http://127.0.0.1:9000/v1/models -H "Authorization: Bearer TU_MISMA_API_KEY"
```

Si devuelve JSON con modelos, el proxy está bien.

## Paso 3 — Exponer el puerto 9000 (obligatorio para Cursor)

### Opción A — ngrok (recomendado)

1. Cuenta en https://ngrok.com y descarga ngrok para Windows
2. `ngrok config add-authtoken TU_TOKEN`
3. Con el proxy corriendo:

```bash
ngrok http 9000
```

Copia la URL **HTTPS** que muestra, por ejemplo: `https://abc123.ngrok-free.app`

### Opción B — Cloudflare Tunnel

```bash
cloudflared tunnel --url http://localhost:9000
```

### Opción C — localtunnel (sin instalar ngrok)

```bash
npx localtunnel --port 9000
```

Usa la URL que te devuelva (debe ser `https://...`).

## Paso 4 — Configurar Cursor

**Settings → Models**

1. **OpenAI API Key**: toggle **ON** + pegá **la misma** `sk-...` que en `.env` (`DEEPSEEK_API_KEY`).
   - El proxy compara el Bearer con esa variable; si no coinciden → 401.
   - Si el override está ON y la key OFF, Cursor falla con modelos vacíos o “not valid”.

2. **Override OpenAI Base URL**: activado  
   Valor (sustituye por tu URL del túnel):

   ```
   https://TU-ID.ngrok-free.app/v1
   ```

   Importante: termina en `/v1`, sin barra extra al final.

3. **Add Custom Model** — preferí nombres del catálogo Cursor (BYOK).
   Cursor a veces rechaza IDs custom **antes** de hablar con tu túnel:

   | Nombre en Cursor (Add Custom Model) | A qué va el proxy |
   |---|---|
   | `gpt-4o` | `deepseek-v4-flash` (rápido, recomendado) |
   | `gpt-4.1` | `deepseek-v4-flash` |
   | `o3` / `o1` | `deepseek-v4-pro` (premium / razonamiento) |

   Si tu versión de Cursor acepta `deepseek-v4-flash` / `deepseek-v4-pro`, también sirven
   (passthrough). Si ves **Model name is not valid**, usá la tabla de arriba.

   No uses `deepseek/deepseek-v4-pro` (ID de OpenRouter). Evitá `deepseek-chat` como nombre
   principal (alias legacy → flash).

4. Desactiva temporalmente otros modelos custom conflictivos, pulsa **Verify**.

5. Abrí un **chat nuevo** y elegí `gpt-4o` (flash) u `o3` (pro). Los chats viejos a veces
   cachean el model ID incorrecto.

## Nota sobre modelos

El flag `-model pro` al arrancar el proxy cambia el modelo por defecto:

```bash
# Modelo por defecto: deepseek-v4-flash
./start-proxy.sh
# o manual:
docker run --rm -p 9000:9000 --env-file .env cursor-deepseek

# Modelo por defecto: deepseek-v4-pro
docker run --rm -p 9000:9000 --env-file .env cursor-deepseek ./proxy -model pro

# Si seleccionas deepseek-v4-pro en Cursor, el proxy respeta esa selección
# y envía deepseek-v4-pro a la API de DeepSeek
```

## Modelo pro (opcional)

El contenedor por defecto usa el modelo `deepseek-v4-flash`. Para usar `deepseek-v4-pro` como predeterminado:

```bash
docker run --rm -p 9000:9000 --env-file .env cursor-deepseek ./proxy -model pro
```

También puedes seleccionar `deepseek-v4-pro` directamente en Cursor sin cambiar el flag, ya que el proxy ahora respeta el modelo que envías desde Cursor.

## Usar el proxy desde cualquier herramienta (no solo Cursor)

El proxy en `http://localhost:9000` es un **punto final OpenAI-compatible universal**. Puedes usarlo desde:

### Clientes HTTP directos

```bash
curl http://localhost:9000/v1/chat/completions \
  -H "Authorization: Bearer $DEEPSEEK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-v4-flash",
    "messages": [{"role": "user", "content": "Hola"}],
    "stream": true
  }'
```

### Código Python (OpenAI SDK)

```python
from openai import OpenAI
client = OpenAI(
    api_key="tu-api-key-deepseek",
    base_url="http://localhost:9000/v1"
)

# Thinking mode por request — controlas si piensa o no
resp = client.chat.completions.create(
    model="deepseek-v4-pro",
    messages=[{"role": "user", "content": "Análisis profundo"}],
    extra_body={"thinking": {"type": "enabled"}},
    reasoning_effort="max"
)
```

### MCP Servers y Agentes

Cualquier MCP server o agente que acepte `base_url` puede apuntar a `http://localhost:9000/v1`:

```json
{
  "mcpServers": {
    "my-agent": {
      "command": "node",
      "args": ["agent.js"],
      "env": {
        "OPENAI_API_KEY": "tu-api-key-deepseek",
        "OPENAI_BASE_URL": "http://localhost:9000/v1"
      }
    }
  }
}
```

### FIM (Fill-in-the-Middle) para Autocompletado de Código

```python
from openai import OpenAI
client = OpenAI(
    api_key="tu-api-key-deepseek",
    base_url="http://localhost:9000/v1/beta"
)
response = client.completions.create(
    model="deepseek-v4-pro",
    prompt="def fib(a):",
    suffix="    return fib(a-1) + fib(a-2)",
    max_tokens=128
)
```

### Chat Prefix Completion

```python
response = client.chat.completions.create(
    model="deepseek-v4-pro",
    messages=[
        {"role": "user", "content": "Escribe quicksort en Python"},
        {"role": "assistant", "content": "```python\n", "prefix": True}
    ],
    stop=["```"]
)
```

### Per-request thinking mode

Ya no depende solo de la variable de entorno. Puedes **controlar el thinking por cada petición**:

| Uso | Request |
|-----|---------|
| **Thinking activado** (razonamiento profundo) | `"thinking": {"type": "enabled"}, "reasoning_effort": "max"` |
| **Thinking desactivado** (respuesta rápida, bajo costo) | `"thinking": {"type": "disabled"}` |
| **Por defecto** (lo que diga `.env`) | Omitir ambos campos |

Si no especificas `thinking`, el proxy aplica `DEEPSEEK_THINKING_ENABLED` del `.env`.

## Dashboard web

Abre [http://localhost:9000/](http://localhost:9000/) en el navegador para ver:
- Estado del proxy, Docker y túnel
- Modelo activo y thinking mode
- Botones para apagar el proxy o iniciar el túnel
- Auto-refresh cada 10 segundos

## Aviso «.env file not found» con Docker

Si ves `Warning: .env file not found` pero justo después `Starting proxy server on :9000` **sin** `DEEPSEEK_API_KEY environment variable is required`, **tu key sí está cargada** vía `docker run --env-file .env`. El programa busca un archivo `.env` dentro del contenedor (donde no existe); es un mensaje engañoso, no significa que tu `.env` en Windows esté mal.

`start-proxy.sh` monta `.env` en `/app/.env` para quitar ese warning. Si usas `docker run` a mano, añade: `-v "$(pwd)/.env:/app/.env:ro"`.

## Problemas frecuentes

| Síntoma | Qué hacer |
|--------|-----------|
| 401 Unauthorized | La key en Cursor debe ser **idéntica** a `DEEPSEEK_API_KEY` en `.env` |
| **Model name is not valid** (`deepseek-v4-pro`, etc.) | **No es el túnel.** Cursor valida el nombre en su lado y ni siquiera hace `POST` al proxy. Workaround: Add Custom Model `gpt-4o` (→ flash) u `o3`/`o1` (→ pro). Key OpenAI ON. Chat nuevo. |
| Model not found (API DeepSeek) | Usá IDs/aliases de la tabla del Paso 4; no nombres con prefijo `deepseek/` |
| Verify falla / timeout | ¿Está Docker + proxy + túnel los tres activos? Probá: `curl -sS https://TU.loca.lt/v1/models` → si responde JSON 401 del proxy, el túnel está OK |
| Override ON pero chat no llega al proxy | Revisá `docker logs cursor-deepseek`: si no hay `POST /v1/chat/completions`, Cursor cortó antes (modelo inválido o key OFF) |
| ngrok "browser warning" | En peticiones API a veces hace falta header `ngrok-skip-browser-warning: true` (Cursor a veces lo gestiona solo) |
| Agent no usa tools | Prueba Chat primero; DeepSeek directo en Cursor es limitado sin proxy |

### Cómo saber si el túnel “levanta” (checklist 30s)

```bash
# 1) Proxy local vivo (sin key → 401 del proxy = bien)
curl -sS -w "\nHTTP:%{http_code}\n" http://127.0.0.1:9000/v1/models

# 2) Mismo cuerpo vía túnel (si coincide, localtunnel está bien)
curl -sS -w "\nHTTP:%{http_code}\n" https://TU-SUBDOMINIO.loca.lt/v1/models
```

Si ambos devuelven `{"error":"Missing or invalid Authorization header"}` con HTTP 401,
**infra OK**. El error rojo de Cursor por model ID es otro problema (ver tabla arriba).

### Debug en 4 capas (post-update Cursor)

Cuando Cursor se actualiza, lo que más se rompe **no** es el proxy sino la config BYOK.
Corré desde Git Bash:

```bash
cd f:/ignacio/Desktop/PROYECTOS/cursor-deepseek
chmod +x debug-cursor.sh
./debug-cursor.sh
```

| Capa | Qué mide | OK | Roto |
|------|----------|-----|------|
| 1 | Docker + `:9000` | HTTP 401 del proxy | container caído |
| 2 | Túnel `loca.lt` | mismo 401 vía HTTPS | URL vieja / tunnel muerto |
| 3 | `settings.json` | URL = túnel activo | desync tras relanzar launcher |
| 4 | `docker logs` | hay `POST /v1/chat/completions` | **Cursor cortó antes** (modelo inválido) |

Modo live (mandá un mensaje en Cursor mientras corre):

```bash
./debug-cursor.sh --watch
```

**Interpretación clave:** si capas 1–3 OK pero capa 4 muestra cero POST, el túnel **sí levanta**
y el problema es 100% Cursor (nombre de modelo, key toggle OFF, o chat cacheado).

#### Qué pasa típicamente al actualizar Cursor

1. **Lista de modelos se resetea** — hay que re-agregar custom model.
2. **OpenAI API Key toggle se apaga solo** tras un error (reportado en foro Cursor).
3. **localtunnel cambia subdominio** — relanzar launcher; si no, URL stale en settings.
4. **`deepseek-v4-pro` validado server-side** — Cursor lo rechaza; usar alias `gpt-4o` / `o3`.
5. **Chats viejos cachean model ID** — siempre probá en chat nuevo.

#### Árbol de decisión rápido

```
¿401 en curl al túnel?
 ├─ NO → relanzar launcher / localtunnel
 └─ SÍ → ¿POST en docker logs al mandar mensaje?
      ├─ NO → Cursor (modelo/key/chat). Usar gpt-4o u o3
      └─ SÍ → proxy/DeepSeek (401 key, 400 reasoning_content, etc.)
```

## Qué resolvió la comunidad (upstream + foro Cursor)

Fuentes: [danilofalcao/cursor-deepseek issues](https://github.com/danilofalcao/cursor-deepseek/issues),
[foro Cursor #160796](https://forum.cursor.com/t/ai-model-not-found-model-name-is-not-valid-deepseek-v4-pro/160796),
[yxlao/deepseek-cursor-proxy](https://github.com/yxlao/deepseek-cursor-proxy).

| Síntoma | Cómo lo resolvieron |
|--------|---------------------|
| Composer bloqueado / API key error | **Misma** `sk-` DeepSeek en Cursor + toggle ON + **Verify**. Endpoint **público** (no localhost). [#5](https://github.com/danilofalcao/cursor-deepseek/issues/5), [#2](https://github.com/danilofalcao/cursor-deepseek/issues/2) |
| Curl al túnel OK, Cursor no | Modelo de prueba oficial del upstream: **`gpt-4o`** (no deepseek-*). Key toggle a veces se apaga solo tras error → reactivar. Atajo: `Ctrl+Shift+0` |
| `Model name is not valid: deepseek-v4-pro` | Bug BYOK de Cursor (post-update / subagents). Staff: **actualizar Cursor**. Tras fix, el error desapareció. Si persiste: alias `gpt-4o`/`o3` |
| `reasoning_content ... must be passed back` | Cursor no reenvía thinking en tool calls. Workaround: [yxlao/deepseek-cursor-proxy](https://github.com/yxlao/deepseek-cursor-proxy) o `DEEPSEEK_THINKING_ENABLED=false` |
| Túnel inestable (loca.lt 503) | Upstream recomienda **Cloudflare Tunnel** o **ngrok**, no localtunnel. [#15](https://github.com/danilofalcao/cursor-deepseek/issues/15), [#29](https://github.com/danilofalcao/cursor-deepseek/issues/29) |
| Requisito | **Cursor Pro** + saldo DeepSeek. Sin Pro, BYOK Agent/Composer no anda. |

### Receta mínima que usa el autor del proxy

```text
OpenAI API Key:     sk-... (igual a DEEPSEEK_API_KEY)  + toggle ON
Override Base URL:  https://TU-PUBLICO/v1
Custom Model:       gpt-4o
Verify → verde
Chat nuevo → gpt-4o
```

Si Verify falla pero `curl` al túnel da 401 del proxy: el problema es Cursor (key OFF / modelo), no el túnel.

## Claude Code (Anthropic API)

El proxy también expone un endpoint Anthropic-compatible en `/anthropic/v1/messages`, lo que permite usar **Claude Code**, **Claude Desktop** y el **SDK Anthropic** con modelos DeepSeek como backend.

### Configurar variables de entorno

**Git Bash / WSL:**

```bash
export ANTHROPIC_BASE_URL=http://localhost:9000/anthropic
export ANTHROPIC_AUTH_TOKEN=sk-tu-api-key
export ANTHROPIC_MODEL=deepseek-v4-pro[1m]
export ANTHROPIC_DEFAULT_OPUS_MODEL=deepseek-v4-pro[1m]
export ANTHROPIC_DEFAULT_SONNET_MODEL=deepseek-v4-pro[1m]
export ANTHROPIC_DEFAULT_HAIKU_MODEL=deepseek-v4-flash
export CLAUDE_CODE_SUBAGENT_MODEL=deepseek-v4-flash
export CLAUDE_CODE_EFFORT_LEVEL=max
```

**PowerShell:**

```powershell
$env:ANTHROPIC_BASE_URL="http://localhost:9000/anthropic"
$env:ANTHROPIC_AUTH_TOKEN="sk-tu-api-key"
$env:ANTHROPIC_MODEL="deepseek-v4-pro[1m]"
$env:ANTHROPIC_DEFAULT_OPUS_MODEL="deepseek-v4-pro[1m]"
$env:ANTHROPIC_DEFAULT_SONNET_MODEL="deepseek-v4-pro[1m]"
$env:ANTHROPIC_DEFAULT_HAIKU_MODEL="deepseek-v4-flash"
$env:CLAUDE_CODE_SUBAGENT_MODEL="deepseek-v4-flash"
$env:CLAUDE_CODE_EFFORT_LEVEL="max"
```

Luego ejecuta Claude Code:

```bash
cd /ruta/a/tu/proyecto
claude
```

> **Nota:** Si usas túnel (ngrok/localtunnel), sustituye `http://localhost:9000` por tu URL HTTPS pública.

### Mapeo de modelos Anthropic

| Modelo solicitado | Modelo DeepSeek |
|---|---|
| `claude-opus-*` | `deepseek-v4-pro` |
| `claude-sonnet-*` | `deepseek-v4-flash` |
| `claude-haiku-*` | `deepseek-v4-flash` |
| `deepseek-v4-pro` | `deepseek-v4-pro` (directo) |
| `deepseek-v4-flash` | `deepseek-v4-flash` (directo) |

### SDK Anthropic (Python)

```python
import anthropic

client = anthropic.Anthropic(
    api_key="tu-api-key-deepseek",
    base_url="http://localhost:9000/anthropic"
)

message = client.messages.create(
    model="deepseek-v4-pro",
    max_tokens=1000,
    system="Eres un asistente útil.",
    messages=[
        {"role": "user", "content": [{"type": "text", "text": "¡Hola!"}]}
    ]
)
print(message.content)
```

### Autenticación

El endpoint Anthropic acepta dos formatos de auth:
- `x-api-key: sk-...` (por defecto del SDK Anthropic)
- `Authorization: Bearer sk-...` (fallback)

Ambos se validan contra `DEEPSEEK_API_KEY` del `.env`.

## Parar todo

```bash
docker stop cursor-deepseek
# Ctrl+C en la terminal de ngrok/localtunnel
```

O abre `http://localhost:9000/` en el navegador y usa el botón **⏹ Apagar proxy**.

## evolucion

- **2026-07-20**: Diagnóstico en vivo — túnel `loca.lt` y proxy `:9000` OK (mismo 401 sin auth). El error de Cursor `Model name is not valid: 'deepseek-v4-pro'` es validación BYOK del cliente (no llega `POST` al proxy). Docs + aliases `gpt-4o`/`gpt-4.1`→flash, `o1`/`o3`→pro; checklist en launcher.
- **2026-07-20 (b)**: Investigación upstream `danilofalcao/cursor-deepseek` (#2,#5,#15,#29) + foro Cursor (#160796) + `yxlao/deepseek-cursor-proxy`. Receta oficial: key DeepSeek + Verify + modelo `gpt-4o`; post-update reactivar toggle; Cloudflare/ngrok preferible a localtunnel; reasoning_content → proxy de yxlao o thinking off.
