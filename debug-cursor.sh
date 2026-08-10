#!/usr/bin/env bash
# Diagnóstico en capas: proxy → túnel → settings Cursor → tráfico real
set -euo pipefail

RED='\033[0;31m'
GRN='\033[0;32m'
YLW='\033[1;33m'
CYN='\033[0;36m'
NC='\033[0m'

ok()   { echo -e "${GRN}✓${NC} $*"; }
warn() { echo -e "${YLW}!${NC} $*"; }
fail() { echo -e "${RED}✗${NC} $*"; }
info() { echo -e "${CYN}→${NC} $*"; }

echo ""
echo "========================================"
echo "  cursor-deepseek · debug Cursor BYOK"
echo "========================================"
echo ""

# ── Capa 1: Docker / proxy local ─────────────────────────────────────────────
info "Capa 1 — Proxy Docker"
if docker ps --filter name=cursor-deepseek --format '{{.Names}}' 2>/dev/null | grep -q cursor-deepseek; then
  ok "Container cursor-deepseek corriendo"
else
  fail "Container NO corre. Ejecutá launcher.bat o ./start-proxy.sh"
  exit 1
fi

LOCAL_CODE=$(curl -sS -m 5 -o /tmp/cds-local-models.json -w '%{http_code}' http://127.0.0.1:9000/v1/models 2>/dev/null || echo "000")
LOCAL_BODY=$(cat /tmp/cds-local-models.json 2>/dev/null || echo "")
if [[ "$LOCAL_CODE" == "401" && "$LOCAL_BODY" == *"Authorization"* ]]; then
  ok "Proxy local responde (401 sin auth = esperado)"
elif [[ "$LOCAL_CODE" == "200" ]]; then
  ok "Proxy local responde 200 en /v1/models"
else
  fail "Proxy local raro: HTTP $LOCAL_CODE — $LOCAL_BODY"
fi

# ── Capa 2: Túnel HTTPS (Cloudflare named; fallback localtunnel) ─────────────
info "Capa 2 — Túnel HTTPS"
TUNNEL_URL=""
CF_HOST="https://deepseek.marascg.com.ar"
TUNNEL_CODE=$(curl -sS -m 8 -o /tmp/cds-tunnel-models.json -w '%{http_code}' "${CF_HOST}/v1/models" 2>/dev/null || echo "000")
TUNNEL_BODY=$(cat /tmp/cds-tunnel-models.json 2>/dev/null || echo "")
if [[ "$TUNNEL_CODE" == "401" && "$TUNNEL_BODY" == *"Authorization"* ]] || [[ "$TUNNEL_CODE" == "200" ]]; then
  TUNNEL_URL="$CF_HOST"
  ok "Cloudflare named tunnel OK: ${CF_HOST} (HTTP ${TUNNEL_CODE})"
else
  warn "Cloudflare ${CF_HOST} → HTTP ${TUNNEL_CODE} (¿cloudflared + proxy?)"
  TUNNEL_LOG="${TEMP:-/tmp}/cursor-deepseek-tunnel.log"
  [[ -f "$TUNNEL_LOG" ]] || TUNNEL_LOG="/tmp/cursor-deepseek-tunnel.log"
  if [[ -f "$TUNNEL_LOG" ]]; then
    TUNNEL_URL=$(grep -oE 'https://[a-z0-9-]+\.loca\.lt' "$TUNNEL_LOG" | head -1 || true)
  fi
  if [[ -n "$TUNNEL_URL" ]]; then
    TUNNEL_CODE=$(curl -sS -m 12 -o /tmp/cds-tunnel-models.json -w '%{http_code}' "$TUNNEL_URL/v1/models" 2>/dev/null || echo "000")
    ok "Fallback localtunnel: $TUNNEL_URL (HTTP $TUNNEL_CODE)"
  else
    fail "Sin túnel usable. En Linux: ./start-tunnel-named.sh (no loca.lt)"
  fi
fi

# ── Capa 3: settings.json + openAIBaseUrl (Linux) ────────────────────────────
info "Capa 3 — Cursor base URL"
SETTINGS="${HOME}/.config/Cursor/User/settings.json"
[[ -f "$SETTINGS" ]] || SETTINGS="${APPDATA:-}/Cursor/User/settings.json"
if [[ -f "$SETTINGS" ]]; then
  CURSOR_URL=$(grep -oE 'https?://[^"]+/v1' "$SETTINGS" | head -1 || true)
  [[ -n "$CURSOR_URL" ]] && ok "settings chatgpt.baseUrl: $CURSOR_URL" || warn "settings sin chatgpt.baseUrl"
else
  warn "No encontré settings.json (Linux: ~/.config/Cursor/User/)"
fi
if [[ -f "${HOME}/.config/Cursor/User/globalStorage/state.vscdb" ]]; then
  python3 - <<'PY' 2>/dev/null || true
import sqlite3, json
from pathlib import Path
db = Path.home() / ".config/Cursor/User/globalStorage/state.vscdb"
key = "src.vs.platform.reactivestorage.browser.reactiveStorageServiceImpl.persistentStorage.applicationUser"
con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
row = con.execute("SELECT value FROM ItemTable WHERE key=?", (key,)).fetchone()
if row:
    d = json.loads(row[0])
    print(f"  openAIBaseUrl={d.get('openAIBaseUrl')}")
    print(f"  useOpenAIKey={d.get('useOpenAIKey')}")
sec = con.execute("SELECT length(value) FROM ItemTable WHERE key='secret://cursorAuth/openAIKey'").fetchone()
print(f"  secret://cursorAuth/openAIKey len={sec[0] if sec else None}")
con.close()
PY
fi

# ── Capa 4: ¿Cursor pegó al proxy alguna vez? ────────────────────────────────
info "Capa 4 — Tráfico desde Cursor (docker logs)"
POST_COUNT=$(docker logs cursor-deepseek 2>&1 | grep -c 'POST /v1/chat/completions' || true)
GET_MODELS=$(docker logs cursor-deepseek 2>&1 | grep -c 'GET /v1/models' || true)

if [[ "$POST_COUNT" -gt 0 ]]; then
  ok "Cursor SÍ llegó al proxy ($POST_COUNT POST /v1/chat/completions)"
  docker logs cursor-deepseek 2>&1 | grep -E 'POST /v1/chat/completions|Invalid|error|401|403|500' | tail -5 | sed -E 's/sk-[A-Za-z0-9_-]+/[REDACTED]/g'
else
  fail "Cursor NUNCA mandó POST al proxy"
  warn "El error es ANTES del túnel: validación de modelo en Cursor"
  echo ""
  echo "  Workaround post-update Cursor:"
  echo "    1. OpenAI API Key toggle ON (misma sk- que DEEPSEEK_API_KEY)"
  echo "    2. Add Custom Model: gpt-4o  (flash)  u  o3  (pro)"
  echo "    3. NO uses deepseek-v4-pro como nombre visible"
  echo "    4. Chat NUEVO + elegí gpt-4o u o3"
  echo "    5. Reiniciá Cursor si el toggle se apagó solo tras un error"
fi

info "GET /v1/models en logs del proxy: $GET_MODELS (Verify o curls manuales)"

# ── Modo watch (opcional) ────────────────────────────────────────────────────
echo ""
if [[ "${1:-}" == "--watch" ]]; then
  info "Modo watch: mandá un mensaje en Cursor y mirá si aparece POST..."
  docker logs -f cursor-deepseek 2>&1 | grep --line-buffered -E 'GET|POST|Invalid|error|401|403|500|deepseek|gpt-4|o3' | sed -E 's/sk-[A-Za-z0-9_-]+/[REDACTED]/g'
else
  info "Para ver tráfico en vivo: ./debug-cursor.sh --watch"
  info "En otra terminal, mandá 'hola' en Cursor con gpt-4o seleccionado"
fi
echo ""
