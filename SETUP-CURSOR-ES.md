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

1. **OpenAI API Key**: pega **la misma** clave que en `.env` (`DEEPSEEK_API_KEY`)
   - El proxy compara Bearer token con esa variable; si no coinciden, responde 401.
   - Activa el toggle de la sección.

2. **Override OpenAI Base URL**: activado  
   Valor (sustituye por tu URL del túnel):

   ```
   https://TU-ID.ngrok-free.app/v1
   ```

   Importante: termina en `/v1`, sin barra extra al final.

3. **Add Custom Model** — usa nombres que el proxy entiende:
   - `deepseek-v4-flash` (modo chat rápido, recomendado)
   - `deepseek-v4-pro` (modelo premium para tareas complejas)
   - `gpt-4o` (alias que el proxy redirige a `deepseek-v4-flash`)

   No uses `deepseek/deepseek-v4-pro` aquí: ese ID es de OpenRouter, no de este proxy.
   Tampoco uses `deepseek-chat` — ese nombre ya no existe como modelo real (el proxy lo mapea a `deepseek-v4-flash` internamente, pero es mejor usar el nombre exacto).

4. Desactiva temporalmente otros modelos custom conflictivos, pulsa **Verify**.

5. En el chat elige **Agent** o Chat y el modelo `deepseek-v4-flash` (o `deepseek-v4-pro` si necesitas más capacidad de razonamiento).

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
| Model not found | Usa `deepseek-v4-flash` o `deepseek-v4-pro`, no nombres con prefijo `deepseek/` |
| Verify falla / timeout | ¿Está Docker + proxy + túnel los tres activos? |
| ngrok "browser warning" | En peticiones API a veces hace falta header `ngrok-skip-browser-warning: true` (Cursor a veces lo gestiona solo) |
| Agent no usa tools | Prueba Chat primero; DeepSeek directo en Cursor es limitado sin proxy |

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
