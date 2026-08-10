#!/usr/bin/env bash
# install.sh — setup BYOK en Linux (Ubuntu 24.04)
# Corre desde la raiz del repo: ./setup/linux/install.sh
set -euo pipefail

GRN='\033[0;32m'; YLW='\033[1;33m'; CYN='\033[0;36m'; NC='\033[0m'
ok()   { echo -e "${GRN}✓${NC} $*"; }
warn() { echo -e "${YLW}!${NC} $*"; }
info() { echo -e "${CYN}→${NC} $*"; }

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

echo "== cursor-deepseek BYOK Linux setup =="

# 0. Validaciones basicas
if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: Docker no instalado. sudo apt install docker.io" >&2
  exit 1
fi

# 1. systemd units
info "Instalando systemd user units..."
mkdir -p "$HOME/.config/systemd/user"
for unit in cursor-deepseek-proxy.service cursor-deepseek-tunnel.service cursor-deepseek.target ollama.service; do
  if [[ -f "$SCRIPT_DIR/systemd/$unit" ]]; then
    cp "$SCRIPT_DIR/systemd/$unit" "$HOME/.config/systemd/user/"
    ok "systemd: $unit"
  else
    warn "No encontre $unit en $SCRIPT_DIR/systemd/"
  fi
done

systemctl --user daemon-reload
systemctl --user enable cursor-deepseek-proxy.service cursor-deepseek-tunnel.service cursor-deepseek.target
systemctl --user enable cursor-deepseek.target
ok "Servicios habilitados. Arrancan solos al iniciar sesion."

# 2. Desktop launcher
info "Instalando launcher..."
mkdir -p "$HOME/.local/share/applications"
cp "$SCRIPT_DIR/Cursor-DeepSeek.desktop" "$HOME/.local/share/applications/"
ok "Launcher: ~/.local/share/applications/Cursor-DeepSeek.desktop"
info "Busca 'DeepSeek' en el menu Super."

# 3. Symlink ~/proyectos -> Proyectos (idempotente)
if [[ ! -L "$HOME/proyectos" ]]; then
  if [[ -d "$HOME/proyectos" ]]; then
    warn "~/proyectos es un directorio real, no un symlink. Moviendo a backup..."
    mv "$HOME/proyectos" "$HOME/proyectos.bak-$(date +%Y%m%d%H%M%S)"
  fi
  ln -s "$HOME/Proyectos" "$HOME/proyectos"
  ok "Symlink: ~/proyectos -> ~/Proyectos"
else
  ok "Symlink ~/proyectos ya existe: $(readlink "$HOME/proyectos")"
fi

# 4. Arrancar los servicios
info "Arrancando servicios..."
"$REPO_ROOT/tools/cursor-deepseek-ctl.sh" up 2>&1 | tail -1

echo ""
echo "=== Proximos pasos ==="
echo ""
echo "1) Cerrar Cursor del todo (File -> Exit)"
echo "2) Inyectar la API key:"
echo "   $SCRIPT_DIR/cursor-inject-openai-key-from-env.sh"
echo "3) Reabrir Cursor -> chat NUEVO -> ds-flash -> mensaje"
echo "4) Verificar: docker logs -f cursor-deepseek | grep --line-buffered POST"
echo ""
ok "Setup BYOK Linux completado."
