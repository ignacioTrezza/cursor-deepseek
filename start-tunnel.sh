#!/usr/bin/env bash
# Túnel HTTPS hacia el proxy (puerto 9000). Ejecutar con el proxy ya corriendo.
set -euo pipefail

PORT="${PORT:-9000}"

log() {
  printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"
}

log "Verificando proxy local en http://127.0.0.1:${PORT} ..."
if command -v curl >/dev/null 2>&1; then
  if curl -sS --max-time 3 "http://127.0.0.1:${PORT}/" >/dev/null 2>&1; then
    log "Proxy local activo."
  else
    log "Aviso: no responde el proxy en :${PORT}."
    log "Inícialo primero con: ./start-proxy.sh"
    exit 1
  fi
else
  log "Aviso: curl no está disponible; no se puede verificar el proxy."
fi

if command -v ngrok >/dev/null 2>&1; then
  log "ngrok detectado. Abriendo túnel en puerto ${PORT}..."
  log "Cuando veas la URL HTTPS, úsala en Cursor como: https://TU-URL/v1"
  exec ngrok http "${PORT}"
fi

if ! command -v npx >/dev/null 2>&1; then
  log "Error: npx no está instalado."
  log "Instala Node.js desde https://nodejs.org para usar localtunnel."
  exit 1
fi

log "ngrok no instalado. Usando localtunnel (npx)..."
log "Nota: la primera vez puede tardar 30-120s sin imprimir nada."
log "Si tarda demasiado, revisa firewall/VPN/proxy corporativo."
log "Cuando aparezca 'your url is: https://...': en Cursor usa https://ESA-URL/v1"

exec npx --yes localtunnel --port "${PORT}"
