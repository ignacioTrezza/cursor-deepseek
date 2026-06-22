#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -f .env ]]; then
  echo "Crea .env desde .env.example y pon DEEPSEEK_API_KEY=sk-..."
  echo "  cp .env.example .env"
  exit 1
fi

if ! grep -q '^DEEPSEEK_API_KEY=sk-' .env 2>/dev/null; then
  if grep -q 'your_deepseek_api_key_here' .env 2>/dev/null; then
    echo "Edita .env: sustituye your_deepseek_api_key_here por tu API key real."
    exit 1
  fi
fi

echo "Construyendo imagen cursor-deepseek (solo la primera vez tarda)..."
docker build -t cursor-deepseek .

docker rm -f cursor-deepseek 2>/dev/null || true

echo "Proxy en http://127.0.0.1:9000 — en otra terminal: ./start-tunnel.sh"
# Git Bash en Windows convierte /app a C:/Program Files/Git/app sin MSYS_NO_PATHCONV
export MSYS_NO_PATHCONV=1
ENV_HOST="$(pwd -W)"
# --env-file inyecta la key; el volumen hace que godotenv lea /app/.env (sin warning)
docker run --rm -p 9000:9000 \
  --env-file .env \
  -v "${ENV_HOST}/.env:/app/.env:ro" \
  --name cursor-deepseek \
  cursor-deepseek
