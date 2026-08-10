#!/usr/bin/env bash
# Control de la stack cursor-deepseek vía systemd --user (proxy + túnel).
# Uso: cursor-deepseek-ctl.sh [setup|up|down|restart|status|logs|watch|smoke|url|models]
set -euo pipefail

GRN='\033[0;32m'; YLW='\033[1;33m'; CYN='\033[0;36m'; RED='\033[0;31m'; NC='\033[0m'
ok()   { echo -e "${GRN}✓${NC} $*"; }
warn() { echo -e "${YLW}!${NC} $*"; }
info() { echo -e "${CYN}→${NC} $*"; }
fail() { echo -e "${RED}✗${NC} $*"; }

TARGET=cursor-deepseek.target
PROXY=cursor-deepseek-proxy.service
TUNNEL=cursor-deepseek-tunnel.service
ENV_FILE="$HOME/Proyectos/cursor-deepseek/.env"
DEBUG="$HOME/Proyectos/cursor-deepseek/debug-cursor.sh"

usage() {
  cat <<EOF
cursor-deepseek-ctl.sh — control de proxy + túnel (systemd --user)

  setup    habilita y arranca todo (una vez)
  up       arranca proxy + túnel
  down     apaga proxy + túnel
  restart  reinicia ambos
  status   estado de ambos servicios
  logs     journalctl de ambos en vivo (Ctrl+C para salir)
  watch    docker logs del proxy filtrando POST/GET
  smoke    diagnóstico completo (debug-cursor.sh)
  url      imprime la base URL que usa Cursor
  models   curl local a /v1/models con la key del .env
  hold X   ejecuta X (up/down/restart/status/smoke/models) y espera Enter antes de cerrar
EOF
}

hold_run() {
  # Para usar desde .desktop Actions: ejecuta el comando y mantiene la terminal abierta.
  local cmd="$1"
  case "$cmd" in
    up|down|restart|status|smoke|models) ;;
    *) fail "hold no soporta '$cmd'. Usá: up down restart status smoke models"; exit 1 ;;
  esac
  "$cmd"
  echo ""
  read -rp "Presioná Enter para cerrar… "
}

setup() {
  systemctl --user daemon-reload
  systemctl --user enable "$PROXY" "$TUNNEL" "$TARGET"
  # Arrancamos explícitamente los servicios; el target los agrupa y habilita autostart.
  systemctl --user start "$PROXY" "$TUNNEL"
  systemctl --user enable "$TARGET"
  ok "Setup completo. Proxy + túnel arrancados. Arrancan solos al iniciar sesión."
}

up()   {
  systemctl --user start "$PROXY" "$TUNNEL"
  ok "Stack arriba (proxy + túnel)."
}
down() {
  # Paramos servicios y target juntos; BindsTo del target asegura consistencia.
  systemctl --user stop "$PROXY" "$TUNNEL" "$TARGET" 2>/dev/null || true
  warn "Stack apagada."
}
restart() {
  systemctl --user restart "$PROXY" "$TUNNEL"
  ok "Stack reiniciada."
}

status() {
  systemctl --user --no-pager status "$PROXY" "$TUNNEL" || true
}

logs() {
  journalctl --user -u "$PROXY" -u "$TUNNEL" -f --no-pager
}

watch() {
  info "Logs del proxy (POST/GET/errores). Mandá un mensaje en Cursor..."
  docker logs -f cursor-deepseek 2>&1 | grep --line-buffered -E 'POST|GET|Invalid|error|401|403|500|deepseek|gpt-4|o3' \
    | sed -E 's/sk-[A-Za-z0-9_-]+/[REDACTED]/g'
}

smoke() {
  [[ -x "$DEBUG" ]] && exec "$DEBUG" || { fail "No encuentro $DEBUG"; exit 1; }
}

url() { echo "https://deepseek.marascg.com.ar/v1"; }

models() {
  [[ -f "$ENV_FILE" ]] || { fail "Falta $ENV_FILE"; exit 1; }
  local key
  key="$(grep '^DEEPSEEK_API_KEY=' "$ENV_FILE" | cut -d= -f2-)"
  curl -sS -w "\nHTTP:%{http_code}\n" http://127.0.0.1:9000/v1/models \
    -H "Authorization: Bearer ${key}" | sed -E 's/(sk-)[A-Za-z0-9_-]+/\1[REDACTED]/g'
}

case "${1:-}" in
  setup)   setup ;;
  up)      up ;;
  down)    down ;;
  restart) restart ;;
  status)  status ;;
  logs)    logs ;;
  watch)   watch ;;
  smoke)   smoke ;;
  url)     url ;;
  models)  models ;;
  hold)    shift; hold_run "${1:-}" ;;
  *)       usage ;;
esac
