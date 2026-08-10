# cursor-deepseek + Cursor (Windows)

Proxy local que adapta las peticiones de Cursor (Agent/Composer) al formato que espera DeepSeek.

> **Guia rapida**: [`setup/windows/README.md`](setup/windows/README.md). Skill: `/setup-deepseek`.
> **Guia Linux**: [`SETUP-CURSOR-LINUX.md`](SETUP-CURSOR-LINUX.md) o [`setup/linux/README.md`](setup/linux/README.md).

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

### Opción A — Cloudflare Named Tunnel (recomendado, persistente)

La opción más estable si ya tenés cuenta Cloudflare con un dominio propio.
URL **fija** (no cambia entre reinicios), no depende de un "quick tunnel" sin
garantías. Medido 2026-07-31: **1.44s** de latencia real (vs 24.22s en
localtunnel, vs 1.7-1.8s en quick tunnel de Cloudflare).

Setup único (una sola vez, requiere tu cuenta Cloudflare + un dominio ya
gestionado ahí):

```powershell
cloudflared tunnel login
# abre el navegador, autorizá la zona de tu dominio (ej: marascg.com.ar)

cloudflared tunnel create cursor-deepseek
# genera un UUID y un archivo de credenciales en %USERPROFILE%\.cloudflared\
```

Crear `%USERPROFILE%\.cloudflared\config.yml`:

```yaml
tunnel: <UUID-que-te-dio-el-create>
credentials-file: C:/Users/TU_USUARIO/.cloudflared/<UUID>.json

ingress:
  - hostname: deepseek.tudominio.com.ar
    service: http://localhost:9000
  - service: http_status:404
```

```powershell
cloudflared tunnel ingress validate      # valida el config.yml
cloudflared tunnel route dns cursor-deepseek deepseek.tudominio.com.ar
# crea el CNAME en tu zona automaticamente
```

Uso diario: `launcher3-cloudflare-named.bat` — levanta Docker + proxy +
`cloudflared tunnel run` (lee el `config.yml` solo) + configura Cursor con
`https://deepseek.tudominio.com.ar/v1` (fijo, no hace falta re-pegar la URL
en Cursor en cada reinicio).

### Opción B — Cloudflare quick tunnel (sin cuenta, URL random)

```bash
cloudflared tunnel --url http://localhost:9000
```

Imprime una URL random `*.trycloudflare.com` que **cambia cada vez** que la
relanzás. Cloudflare la documenta explícitamente como modo "para probar
rápido", **sin garantía de uptime**. Medido 2026-07-31: 1.7-1.8s de latencia,
mucho mejor que localtunnel, pero sin la estabilidad del Named Tunnel.
Uso: `launcher2-cloudflare.bat`.

### Opción C — ngrok

1. Cuenta en https://ngrok.com y descarga ngrok para Windows
2. `ngrok config add-authtoken TU_TOKEN`
3. Con el proxy corriendo:

```bash
ngrok http 9000
```

Copia la URL **HTTPS** que muestra, por ejemplo: `https://abc123.ngrok-free.app`

### Opción D — localtunnel (no recomendado, latencia alta)

```bash
npx localtunnel --port 9000
```

Usa la URL que te devuelva (debe ser `https://...`). Uso: `launcher.bat`
(el launcher original). Medido 2026-07-31: **24.22s** de latencia para el
mismo request que en Cloudflare tardó 1.2-1.8s — localtunnel se degrada sin
aviso. Mantenido solo para comparar si algún día Cloudflare fallara.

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

3. **Add Custom Model** — usá nombres que Cursor no hijackee a Grok/Composer.

   | Nombre en Cursor (Add Custom Model) | A qué va el proxy | Notas |
   |---|---|---|
   | `ds-flash` | `deepseek-v4-flash` | **Recomendado** (neutro, BYOK) |
   | `ds-pro` | `deepseek-v4-pro` | **Recomendado** (neutro, BYOK) |
   | `gpt-4o` | `deepseek-v4-flash` | Alias catálogo; a veces sirve |
   | `o3` / `o1` | `deepseek-v4-pro` | **Evitar en Agent**: Cursor puede saltar solo a **Grok** |
   | `deepseek-v4-flash` / `deepseek-v4-pro` | passthrough | Solo si tu build no dice *not valid* |

   No uses `deepseek/deepseek-v4-pro` (OpenRouter). Evitá `deepseek-chat` como nombre principal.

### Si elegís un modelo y Cursor salta solo a Grok

Eso **no** es el proxy. Grok/Composer son first-party de Cursor: esa request
**nunca** llega a `loca.lt` (por eso los logs quedan en solo `GET /v1/models`).

Qué hacer:

1. Settings → Models → Add Custom Model: `ds-pro` (o `ds-flash`).
2. OpenAI API Key **ON** + misma `sk-` que `DEEPSEEK_API_KEY` + **Verify**.
3. Override Base URL ON (tu túnel `/v1`).
4. En el picker: elegí **explícitamente** `ds-pro` — no Auto, no Grok, no Composer.
5. **Chat nuevo**. Si el picker vuelve a Grok, cancelá y re-elegí `ds-pro`.
6. Mandá “hola” y mirá: `docker logs --tail 20 cursor-deepseek` → tiene que haber
   `POST /v1/chat/completions`. Sin POST = sigue sin DeepSeek.

### Por qué a veces hay que mentir el label

1. Cursor valida el string del modelo en el **cliente** antes del túnel.
2. `deepseek-v4-*` → a veces *Model name is not valid* (cero request).
3. `o3` → Cursor lo trata como modelo propio y, con BYOK/override, puede fallar
   y caer a Auto/Grok (cero request al proxy).
4. Nombres neutros (`ds-pro`) + mapeo en el proxy = camino más estable hoy.

**Prueba de verdad:** solo cuenta el `POST` en logs del container.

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

## Visión (imágenes) — routing automático a OpenRouter

DeepSeek **no es multimodal**: la API rechaza contenido `image_url` (HTTP 400 `unknown variant 'image_url'`). El proxy resuelve esto con **routing automático por contenido**:

- **Request de solo texto** → DeepSeek (igual que siempre, `deepseek-v4-flash` / `deepseek-v4-pro`).
- **Request que contiene una imagen** (`image_url` en cualquier mensaje) → se redirige a **OpenRouter** con un modelo de visión, y la respuesta vuelve a Cursor con tu alias original (`ds-flash` / `ds-pro`). **Transparente: no cambiás nada en Cursor.**

### Cómo funciona

1. El proxy escanea los `messages[]` del request en busca de bloques `content` con `type: "image_url"`.
2. Si no hay imagen: comportamiento actual (mapeo de modelo, flatten de contenido, thinking mode).
3. Si hay imagen:
   - Se **omite el flatten** (los bloques de imagen se conservan tal cual).
   - Se eliminan campos que el modelo de visión no entiende (`thinking`, `reasoning_effort`).
   - El request se reenvía a `https://openrouter.ai/api/v1/chat/completions` con el modelo de visión configurado.
   - La respuesta (streaming o no) se reescribe con el modelo original que pidió Cursor.

### Configuración

```bash
# en .env
OPENROUTER_API_KEY=sk-or-v1-...        # ya existente
VISION_MODEL=google/gemma-4-26b-a4b-it:free   # opcional, default es este
```

Modelos free con visión en OpenRouter verificados (2026-08-01):

| Modelo | Contexto | Nota |
|---|---|---|
| `google/gemma-4-26b-a4b-it:free` | 262K | **Default** — Gemma 4, 4B activos (rápido) |
| `google/gemma-4-31b-it:free` | 262K | Gemma 4 31B denso |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | 256K | Con razonamiento (mayor latencia) |
| `nvidia/nemotron-nano-12b-v2-vl:free` | 128K | Chico y veloz |
| `nvidia/nemotron-3.5-content-safety:free` | 128K | Modelo de safety |

El catálogo free cambia con frecuencia — para ver los vigentes: `https://openrouter.ai/models` filtrando por `:free` y multimodal.

### Límites y advertencias

- **Free tier de OpenRouter: 50 requests/día** (20 RPM) sin cargar crédito; **1000/día** con USD 10 o más de crédito cargado.
- El modelo de visión **no es DeepSeek**: para entender la imagen se usa Gemma/Nemotron de OpenRouter. DeepSeek sigue siendo el motor para todo lo demás (código, texto).
- La latencia del resumen de imagen depende del proveedor free (puede variar en picos de uso).
- Si `OPENROUTER_API_KEY` no está en `.env`, un request con imagen responde error claro (`500 {"error":"VISION_ENABLED pero OPENROUTER_API_KEY no configurada"}`) — el texto normal sigue andando.
- **Alcance actual**: el routing aplica a `/v1/chat/completions` (el endpoint que usa Cursor BYOK). El endpoint Anthropic (`/anthropic/v1/messages`) todavía no rutea imágenes.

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
| **Model name is not valid** (`ds-pro`, `deepseek-v4-pro`, etc.) | **Casi siempre: OpenAI API Key toggle OFF** (staff Cursor). Con override ON y key OFF, el backend de Cursor rechaza IDs custom. Reactivá el toggle, pegá la misma `sk-` del `.env`, Verify, chat nuevo. Si persiste: `gpt-4o` (→ flash). |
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
| Túnel inestable (loca.lt 503 o lento) | Upstream recomienda **Cloudflare Tunnel** o **ngrok**, no localtunnel. [#15](https://github.com/danilofalcao/cursor-deepseek/issues/15), [#29](https://github.com/danilofalcao/cursor-deepseek/issues/29). Medido 2026-07-31: mismo request 1.27s local vs 24.22s vía loca.lt — 20x de tax solo por el túnel. |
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
- **2026-07-30**: Re-diagnóstico con launcher OK (`twelve-games-mate.loca.lt`). Proxy Up, local+túnel 401 idéntico, `chatgpt.baseUrl` correcto. Logs del container: solo `GET /v1/models` (nuestros curls), **cero** `POST /v1/chat/completions`. Conclusión firme: el launcher ya está funcionando; Cursor corta por el ID visible `deepseek-v4-pro` antes de hablar con el túnel. Fix operativo: custom model `o3` (→ pro) o `gpt-4o` (→ flash) + chat nuevo. No hace falta tocar Docker ni la API key del `.env` si el túnel ya da 401 del proxy.
- **2026-07-30 (b)**: Doc del “por qué el alias de otra compañía”: es label BYOK de Cursor, no provider real. Criterio de verdad = `POST` en logs del proxy; chat que “anda” sin POST = modelos Cursor, no DeepSeek.
- **2026-07-30 (c)**: Usuario confirma: elige `o3` y Cursor salta solo a Grok; logs siguen sin `POST`. Aliases neutros `ds-pro`/`ds-flash` en `mapModel` + docs/checklist (evitar o3 en Agent; Grok = first-party, nunca llega al túnel). Rebuild Docker obligatorio.
- **2026-07-31**: Tras relaunch OK (`shaggy-cameras-join.loca.lt`), vuelve `Model name is not valid: 'ds-pro'` con cero POST. Staff Cursor: ese error = key OpenAI no adjuntada (toggle OFF). Docs: priorizar reactivar key+Verify sobre cambiar nombre/túnel.
- **2026-07-31 (b)**: Hipótesis descartada — `ds-flash` con `thinking:false` también tardó. Medido con cronómetro, mismo body, sin reasoning: **local `:9000` → DeepSeek: 1.27s**. **Mismo request vía túnel `loca.lt`: 24.22s**. Culpable real: el túnel gratuito `loca.lt`, no el reasoning effort (revertido a `high` a pedido del usuario). En un turno de Agent con varios round-trips, ese ~20x de latencia por request se acumula a minutos.
- **2026-07-31 (c)**: Migrado a **Cloudflare Tunnel** (quick tunnel, sin cuenta). `winget upgrade Cloudflare.cloudflared` (2025.4.0→2026.7.3, el binario no estaba en PATH tras la instalación previa). Mismo request cronometrado vía Cloudflare: **1.81s** (vs 24.22s en loca.lt). `chatgpt.baseUrl` actualizado a la URL `*.trycloudflare.com`. Pendiente: el launcher (`launcher.ps1`) sigue usando `npx localtunnel`; falta migrarlo a `cloudflared tunnel --url` para que quede persistente entre reinicios (hoy el túnel de Cloudflare se lanzó a mano, no vía launcher, y es efímero: se pierde si se cierra la terminal o Windows).
- **2026-07-31 (d)**: Creado `launcher2-cloudflare.bat`/`.ps1` (nuevo, no reemplaza a `launcher.bat`) — mismo flujo Docker+proxy, pero usa `cloudflared tunnel --url` en vez de `npx localtunnel`. Probado end-to-end de forma independiente: proxy Up, túnel registrado sin errores, `settings.json` autoconfigurado, request real **1.70s**.
- **2026-07-31 (e)**: Usuario señala correctamente que "sin cuenta" fue mal encuadrado — el quick tunnel no *requiere* cuenta, pero el usuario sí tiene una cuenta Cloudflare real (con dominios `marascg.com.ar`, `peritando.com.ar`, `queco.com.ar`). Migrado a **Named Tunnel**: `cloudflared tunnel login` (autorizado automáticamente, sesión de navegador ya activa) → `cloudflared tunnel create cursor-deepseek` (UUID `2f739678-119e-4155-af7e-230b920c6fed`) → `config.yml` en `%USERPROFILE%\.cloudflared\` con ingress a `localhost:9000` → `cloudflared tunnel route dns cursor-deepseek deepseek.marascg.com.ar` (CNAME creado en la zona). Nuevo `launcher3-cloudflare-named.bat`/`.ps1` (no toca los anteriores): usa `cloudflared tunnel run` (lee `config.yml` solo, sin parsear URL random). Probado end-to-end: 4 conexiones QUIC registradas (vs 1 en quick tunnel), `settings.json` → `https://deepseek.marascg.com.ar/v1`, request real **1.44s**, `POST /v1/chat/completions` confirmado en logs del proxy. URL fija, no vuelve a cambiar entre reinicios.
- **2026-08-01**: Prueba de visión con imagen real (PNG 440KB, screenshot). Resultado concluyente: **el modelo DeepSeek no es multimodal**. Envío de la imagen en base64 (`image_url`) directo a `api.deepseek.com` con `deepseek-v4-flash` → HTTP 400 `unknown variant 'image_url', expected 'text'`. Implicaciones: (1) Cursor muestra el adjunto pero el modelo de atrás no puede procesarlo — el asistente recibe la referencia al archivo pero no los píxeles; (2) el proxy también aplana contenido multimodal a texto (`handlePassthrough`, bloques `type:"image_url"` se descartan), pero aunque se arreglara eso, la API de DeepSeek igual rechaza imágenes; (3) el túnel quedó descartado como causa con evidencia — la imagen se lee de disco local y el rechazo ocurre en la API upstream. Si se necesita visión real, hay que usar un modelo multimodal (no DeepSeek vía este setup).
- **2026-08-10 (migración Linux)**: Toda la saga BYOK en Linux (campo de key sin foco, `secret://cursorAuth/openAIKey` ausente, plaintext descartado, keyring no leído por BYOK, fix `password-store=basic` + OSCrypt `peanuts` → Buffer JSON cifrado en `state.vscdb`) está documentada en **[SETUP-CURSOR-LINUX.md](SETUP-CURSOR-LINUX.md)**. Proxy + named tunnel ahora corren como **servicios systemd user** (`cursor-deepseek.target`), con control vía `tools/cursor-deepseek-ctl.sh` (`up|down|status|logs|watch|smoke`). `~/proyectos` → symlink a `~/Proyectos`. La prueba de verdad sigue siendo `docker logs -f cursor-deepseek | grep POST`.
- **2026-08-10 (empaquetado)**: Creado `setup/` con paquetes por plataforma: `setup/linux/` (scripts adaptados, systemd units, desktop launcher, cloudflared template, `install.sh`) y `setup/windows/` (guia con referencias a launchers). Rule `sdd-setup-onboarding` y skill `setup-deepseek` para onboarding automatico desde Cursor. `docker-compose.yml` agregado como alternativa a `docker run` manual.
- **2026-08-10 (cierre migración)**: Launchers Windows encontrados en `Desktop/asd/cursor-deepseek/` (el plan previo creía que no existían) y copiados a `setup/windows/`: `launcher.ps1/.bat`, `launcher2-cloudflare.ps1/.bat` (quick tunnel), `launcher3-cloudflare-named.ps1/.bat` (named tunnel), `crear-acceso-directo.ps1`, `debug-cursor.sh`. `setup/windows/README.md` actualizado con tabla de scripts y flujo. `SETUP-CURSOR-ES.md` queda como bitácora histórica Windows; la guía activa de Windows vive en `setup/windows/README.md`.
