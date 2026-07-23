# DeepSeek API Proxy

A high-performance HTTP/2-enabled proxy server designed specifically to enable Cursor IDE's Composer to use DeepSeek's, OpenRouter's and Ollama's language models. This proxy translates OpenAI-compatible API requests to DeepSeek/OpenRouter/Ollama API format, allowing Cursor's Composer and other OpenAI API-compatible tools to seamlessly work with these models.

## Primary Use Case

This proxy was created to enable Cursor IDE users to leverage DeepSeek's, OpenRouter's and Ollama's powerful language models through Cursor's Composer interface as an alternative to OpenAI's models. By running this proxy locally, you can configure Cursor's Composer to use these models for AI assistance, code generation, and other AI features. It handles all the necessary request/response translations and format conversions to make the integration seamless.

## Features

- HTTP/2 support for improved performance
- Full CORS support
- Streaming responses
- Support for function calling/tools
- Automatic message format conversion
- Compression support (Brotli, Gzip, Deflate)
- Compatible with OpenAI API client libraries
- API key validation for secure access
- Docker container support with multi-variant builds

## Prerequisites

- Cursor Pro Subscription
- Go 1.19 or higher
- DeepSeek or OpenRouter API key
- Ollama server running locally (optional, for Ollama support)
- Public Endpoint

## Installation

1. Clone the repository
2. Install dependencies:
```bash
go mod download
```

### Docker Installation

The proxy supports both DeepSeek and OpenRouter variants. Choose the appropriate build command for your needs:

1. Build the Docker image:
   - For DeepSeek (default):
   ```bash
   docker build -t cursor-deepseek .
   ```
   - For OpenRouter:
   ```bash
   docker build -t cursor-openrouter --build-arg PROXY_VARIANT=openrouter .
   ```
   - For Ollama:
   ```bash
   docker build -t cursor-ollama --build-arg PROXY_VARIANT=ollama .
   ```

2. Configure environment variables:
   - Copy the example configuration:
   ```bash
   cp .env.example .env
   ```
   - Edit `.env` and add your API key (either DeepSeek or OpenRouter)

3. Run the container:
```bash
docker run -p 9000:9000 --env-file .env cursor-deepseek
# OR for OpenRouter
docker run -p 9000:9000 --env-file .env cursor-openrouter
# OR for Ollama
docker run -p 9000:9000 --env-file .env cursor-ollama
```

## Configuration

The repository includes an `.env.example` file showing the required environment variables. To configure:

1. Copy the example configuration:
```bash
cp .env.example .env
```

2. Edit `.env` and add your API key:
```bash
# For DeepSeek
DEEPSEEK_API_KEY=your_deepseek_api_key_here

# OR for OpenRouter
OPENROUTER_API_KEY=your_openrouter_api_key_here

# OR for Ollama
OLLAMA_API_KEY=your_ollama_api_key_here
```

Note: Only configure ONE of the API keys based on which variant you're using.

## Usage

1. Start the proxy server:
```bash
go run proxy.go
# OR you can specify a model:
go run proxy.go -model coder
# OR
go run proxy.go -model chat
# OR for OpenRouter
go run proxy-openrouter.go
# OR for Ollama
go run proxy-ollama.go
```

The server will start on port 9000 by default.

2. Use the proxy with your OpenAI API clients by setting the base URL to `http://your-public-endpoint:9000/v1`


## Exposing the Endpoint Publicly

You can expose your local proxy server to the internet using ngrok or similar services. This is useful when you need to access the proxy from external applications or different networks.

### Using ngrok

1. Install ngrok from https://ngrok.com/download

2. Start your proxy server locally (it will run on port 9000)

3. In a new terminal, run ngrok:
```bash
ngrok http 9000
```

4. ngrok will provide you with a public URL (e.g., https://your-unique-id.ngrok.io)

5. Use this URL as your OpenAI API base URL in Cursor's settings:
```
https://your-unique-id.ngrok.io/v1
```

### Alternative Methods

You can also use other services to expose your endpoint:

1. **Cloudflare Tunnel**: 
   - Install cloudflared
   - Run: `cloudflared tunnel --url http://localhost:9000`

2. **LocalTunnel**:
   - Install: `npm install -g localtunnel`
   - Run: `lt --port 9000`

Remember to always secure your endpoint appropriately when exposing it to the internet.

---

## Claude Code Integration (Anthropic API)

The proxy exposes an Anthropic-compatible API endpoint at `/anthropic/v1/messages`, enabling you to use **Claude Code**, **Claude Desktop App**, and the **Anthropic SDK** with DeepSeek models as the backend.

### Setup

Set these environment variables to point Claude Code to the proxy:

**Linux / Mac:**

```bash
export ANTHROPIC_BASE_URL=http://localhost:9000/anthropic
export ANTHROPIC_AUTH_TOKEN=<your DeepSeek API Key>
export ANTHROPIC_MODEL=deepseek-v4-pro[1m]
export ANTHROPIC_DEFAULT_OPUS_MODEL=deepseek-v4-pro[1m]
export ANTHROPIC_DEFAULT_SONNET_MODEL=deepseek-v4-pro[1m]
export ANTHROPIC_DEFAULT_HAIKU_MODEL=deepseek-v4-flash
export CLAUDE_CODE_SUBAGENT_MODEL=deepseek-v4-flash
export CLAUDE_CODE_EFFORT_LEVEL=max
```

**Windows (PowerShell):**

```powershell
$env:ANTHROPIC_BASE_URL="http://localhost:9000/anthropic"
$env:ANTHROPIC_AUTH_TOKEN="<your DeepSeek API Key>"
$env:ANTHROPIC_MODEL="deepseek-v4-pro[1m]"
$env:ANTHROPIC_DEFAULT_OPUS_MODEL="deepseek-v4-pro[1m]"
$env:ANTHROPIC_DEFAULT_SONNET_MODEL="deepseek-v4-pro[1m]"
$env:ANTHROPIC_DEFAULT_HAIKU_MODEL="deepseek-v4-flash"
$env:CLAUDE_CODE_SUBAGENT_MODEL="deepseek-v4-flash"
$env:CLAUDE_CODE_EFFORT_LEVEL="max"
```

Then run Claude Code:

```bash
cd /path/to/my-project
claude
```

> **Note:** If exposing the proxy via tunnel, use your tunnel URL instead of `http://localhost:9000`.

### Using the Anthropic SDK (Python)

```python
import anthropic

client = anthropic.Anthropic(
    api_key="<your DeepSeek API Key>",
    base_url="http://localhost:9000/anthropic"
)

message = client.messages.create(
    model="deepseek-v4-pro",
    max_tokens=1000,
    system="You are a helpful assistant.",
    messages=[
        {"role": "user", "content": [{"type": "text", "text": "Hello!"}]}
    ]
)
print(message.content)
```

### Anthropic Model Mapping

The proxy applies the same mapping as the DeepSeek Anthropic API:

| Requested Model | DeepSeek Model |
|----------------|----------------|
| `claude-opus-*` | `deepseek-v4-pro` |
| `claude-sonnet-*` | `deepseek-v4-flash` |
| `claude-haiku-*` | `deepseek-v4-flash` |
| `deepseek-v4-pro` | `deepseek-v4-pro` (passthrough) |
| `deepseek-v4-flash` | `deepseek-v4-flash` (passthrough) |
| *(any other)* | passthrough |

### Authentication

The Anthropic endpoint accepts two auth header formats:
- `x-api-key: sk-...` (default for Anthropic SDK)
- `Authorization: Bearer sk-...` (fallback)

Both validate against `DEEPSEEK_API_KEY` from your `.env` file.

---

## API Reference — Endpoints Completos

The proxy exposes **every DeepSeek API capability** on port 9000. Use `http://localhost:9000` (or your tunnel URL) as the OpenAI base URL in any client.

### Endpoints

| Método | Ruta Proxy | DeepSeek Target | Descripción |
|--------|-----------|-----------------|-------------|
| `POST` | `/v1/chat/completions` | `/chat/completions` | Chat completions (principal) |
| `POST` | `/v1/completions` | `/beta/completions` | Prompt / FIM completions |
| `POST` | `/v1/beta/completions` | `/beta/completions` | FIM Completion (Fill-In-the-Middle) |
| `POST` | `/v1/beta/chat/completions` | `/beta/chat/completions` | Chat Prefix Completion (assistant `prefix: true`) |
| `POST` | `/anthropic/v1/messages` | `/anthropic/v1/messages` | Anthropic Messages API — **Claude Code, Claude Desktop, SDK Anthropic** |
| `POST` | `/anthropic/v1/messages/count_tokens` | `/anthropic/v1/messages/count_tokens` | Anthropic token counting |
| `GET` | `/v1/models` | `/models` | Listado dinámico de modelos (proxy en tiempo real) |
| `GET` | `/` | — | Dashboard de estado del proxy |
| `POST` | `/api/shutdown` | — | Apagar el proxy gracefulmente |
| `POST` | `/api/start-tunnel` | — | Iniciar ngrok/localtunnel |
| `GET` | `/api/status` | — | Estado del proxy (JSON) |

### Parámetros Soportados (passthrough completo)

Todos los parámetros de la [API oficial de DeepSeek](https://api-docs.deepseek.com/api/create-chat-completion) se pasan a través **sin pérdida**:

| Parámetro | Dónde se usa | Passthrough |
|-----------|-------------|-------------|
| `model` | `deepseek-v4-flash`, `deepseek-v4-pro` | ✅ (mapeado para compatibilidad Cursor) |
| `messages` | sistema, usuario, asistente, tool | ✅ (role `function` → `tool` automático) |
| `stream` | `true`/`false` | ✅ |
| `stream_options.include_usage` | tokens en streaming | ✅ |
| `temperature` | muestreo (0–2) | ✅ |
| `top_p` | nucleus sampling | ✅ |
| `max_tokens` | límite de generación | ✅ |
| `stop` | secuencias de parada | ✅ |
| `frequency_penalty` | (deprecated, se ignora) | ✅ (passthrough) |
| `presence_penalty` | (deprecated, se ignora) | ✅ (passthrough) |
| `response_format` | `{"type": "json_object"}` | ✅ |
| `tools` | function calling | ✅ |
| `tool_choice` | `auto`, `none`, `required`, o específico | ✅ |
| `tool_choice[n].function.strict` | strict mode (beta) | ✅ |
| `user_id` | aislamiento KVCache | ✅ |
| `logprobs` | log probabilities | ✅ |
| `top_logprobs` | top-k logprobs (≤20) | ✅ |
| `thinking` | `{"type": "enabled/disabled"}` | ✅ (per-request, **nuevo**) |
| `reasoning_effort` | `"high"`, `"max"` (o legacy: `low`, `medium`, `xhigh`) | ✅ (per-request, **nuevo**) |
| `extra_body` | parámetros extra SDK | ✅ (se extrae automáticamente) |
| `prefix` | en mensaje assistant (beta) | ✅ (passthrough a beta endpoint) |
| `reasoning_content` | en mensaje assistant (beta) | ✅ (passthrough) |

### Campos de Respuesta Preservados

Toda la respuesta de DeepSeek se ha reenviado íntegramente, incluyendo:

- `id`, `object`, `created`, `model`, `system_fingerprint`
- `choices[].message.content`, `reasoning_content`, `tool_calls`, `role`
- `choices[].logprobs.content`, `choices[].logprobs.reasoning_content`
- `choices[].finish_reason` (incluye `tool_calls`, `insufficient_system_resource`, etc.)
- `usage.prompt_tokens`, `completion_tokens`, `total_tokens`
- `usage.prompt_cache_hit_tokens`, `prompt_cache_miss_tokens` (Context Caching)
- `usage.completion_tokens_details.reasoning_tokens`
- Streaming: `choices[].delta.content`, `reasoning_content`, `tool_calls`
- Streaming: chunk final con `usage` (si `stream_options.include_usage: true`)

### Thinking Mode — Control por Request

El proxy respeta **por request** el modo thinking. Ya no es solo global:

```bash
# Thinking habilitado (alta calidad)
curl http://localhost:9000/v1/chat/completions \
  -H "Authorization: Bearer $DEEPSEEK_API_KEY" \
  -d '{
    "model": "deepseek-v4-pro",
    "messages": [{"role": "user", "content": "Razonamiento profundo"}],
    "thinking": {"type": "enabled"},
    "reasoning_effort": "high"
  }'

# Thinking deshabilitado (respuesta rápida)
curl http://localhost:9000/v1/chat/completions \
  -H "Authorization: Bearer $DEEPSEEK_API_KEY" \
  -d '{
    "model": "deepseek-v4-flash",
    "messages": [{"role": "user", "content": "Respuesta rápida"}],
    "thinking": {"type": "disabled"}
  }'
```

Si no se especifica `thinking`, el proxy aplica el valor de `DEEPSEEK_THINKING_ENABLED` en `.env`.

### Ejemplos de Uso

**Desde cualquier cliente OpenAI:**

```python
from openai import OpenAI
client = OpenAI(
    api_key="TU_DEEPSEEK_API_KEY",
    base_url="http://localhost:9000/v1"
)

# Chat simple
response = client.chat.completions.create(
    model="deepseek-v4-flash",
    messages=[{"role": "user", "content": "Hola"}]
)

# Con thinking mode
response = client.chat.completions.create(
    model="deepseek-v4-pro",
    messages=[{"role": "user", "content": "Problema complejo"}],
    extra_body={"thinking": {"type": "enabled"}},
    reasoning_effort="max"
)

# FIM (Fill-in-the-Middle)
response = client.completions.create(
    model="deepseek-v4-pro",
    prompt="def fib(a):",
    suffix="    return fib(a-1) + fib(a-2)",
    max_tokens=128
)
# Nota: usa client.base_url = "http://localhost:9000/v1/beta"
# o el proxy auto-redirige /v1/completions al beta endpoint

# Tool calling
response = client.chat.completions.create(
    model="deepseek-v4-pro",
    messages=[{"role": "user", "content": "Tiempo en Madrid"}],
    tools=[{
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Obtener clima",
            "parameters": {
                "type": "object",
                "properties": {"location": {"type": "string"}},
                "required": ["location"]
            }
        }
    }]
)

# Chat Prefix Completion (beta)
response = client.chat.completions.create(
    model="deepseek-v4-pro",
    messages=[
        {"role": "user", "content": "Código quicksort"},
        {"role": "assistant", "content": "```python\n", "prefix": True}
    ],
    stop=["```"]
)
```

### Model Mapping (DeepSeek Variant)

| Cursor Model Name | Actual DeepSeek Model | Notes |
|---|---|---|
| `deepseek-v4-flash` | `deepseek-v4-flash` | Passthrough directo (rápido, económico) |
| `deepseek-v4-pro` | `deepseek-v4-pro` | Passthrough directo (premium, razonamiento) |
| `gpt-4o`, `gpt-4.1` | `deepseek-v4-flash` | Alias catálogo Cursor (BYOK) |
| `o3`, `o1`, `o1-preview`, `o1-mini` | `deepseek-v4-pro` | Alias catálogo Cursor (BYOK) |
| `deepseek-chat` | `deepseek-v4-flash` | Alias histórico |
| `coder` | `deepseek-v4-flash` | Alias para código |
| *(cualquier otro)* | **passthrough** | Se envía tal cual a DeepSeek |

> **Novedad:** Modelos desconocidos ahora se pasan **sin mapear** a DeepSeek. Si en el futuro DeepSeek añade un nuevo modelo, funciona sin actualizar el proxy.
>
> **Cursor tip:** si ves `Model name is not valid: 'deepseek-v4-pro'`, el túnel puede estar bien — Cursor rechazó el ID antes del proxy. Usá `gpt-4o` / `o3` (ver `SETUP-CURSOR-ES.md`).

### Model Mapping (OpenRouter Variant)

- `deepseek/deepseek-chat` for OpenRouter's DeepSeek model

## Dependencies

- `github.com/andybalholm/brotli` - Brotli compression support
- `github.com/joho/godotenv` - Environment variable management
- `golang.org/x/net` - HTTP/2 support

## Security

- The proxy includes CORS headers for cross-origin requests
- API keys are required and validated against environment variables
- Secure handling of request/response data
- Strict API key validation for all requests
- HTTPS support through HTTP/2
- Environment variables are never committed to the repository

## License

This project is licensed under the GNU General Public License v2.0 (GPLv2). See the [LICENSE.md](LICENSE.md) file for details.

## evolucion

- **2026-07-20**: Documented Cursor BYOK rejection of `deepseek-*` IDs; added catalog aliases `gpt-4.1`→flash and `o1`/`o3`→pro in `mapModel`. See `SETUP-CURSOR-ES.md`.
