#!/usr/bin/env bash
# Named Cloudflare Tunnel → deepseek.marascg.com.ar → localhost:9000
# Requiere: proxy corriendo (./start-proxy.sh) + ~/.cloudflared/config.yml
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-9000}"
WAIT_SECS="${WAIT_SECS:-90}"
CF_BIN="${CLOUDFLARED_BIN:-$HOME/.local/bin/cloudflared}"
[[ -x "$CF_BIN" ]] || CF_BIN="$(command -v cloudflared || true)"

log() { printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"; }

if [[ -z "$CF_BIN" || ! -x "$CF_BIN" ]]; then
  log "Error: no encuentro cloudflared. Esperado en ~/.local/bin/cloudflared"
  exit 1
fi

if [[ ! -f "$HOME/.cloudflared/config.yml" ]]; then
  log "Error: falta $HOME/.cloudflared/config.yml"
  exit 1
fi

log "Esperando proxy en http://127.0.0.1:${PORT} (hasta ${WAIT_SECS}s)..."
ok=0
for ((i=1; i<=WAIT_SECS; i++)); do
  if curl -sS --max-time 2 "http://127.0.0.1:${PORT}/" >/dev/null 2>&1; then
    ok=1
    break
  fi
  sleep 1
done
if [[ "$ok" -ne 1 ]]; then
  log "Error: no responde el proxy en :${PORT} tras ${WAIT_SECS}s."
  log "En OTRA terminal (dejala abierta): cd ~/proyectos/cursor-deepseek && ./start-proxy.sh"
  log "Cuando veas 'Listening on :9000', volvé a correr este script."
  exit 1
fi

log "Proxy local activo."
log "Levantando named tunnel → https://deepseek.marascg.com.ar"
log "En Cursor: base URL = https://deepseek.marascg.com.ar/v1"
exec "$CF_BIN" tunnel run
