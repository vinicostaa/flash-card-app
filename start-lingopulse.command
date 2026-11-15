#!/bin/zsh

export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"

PROJECT_DIR="/Users/maykellcosta/Documents/flash-card-app"
PORT=5173
URL="http://localhost:${PORT}"
LOG_FILE="${PROJECT_DIR}/data/server.log"

cd "${PROJECT_DIR}" || exit 1
mkdir -p "${PROJECT_DIR}/data"

echo "Iniciando LingoPulse em ${URL}..."

# Se a porta 5173 ainda não estiver rodando, inicia o servidor Vite em background
if ! /usr/bin/nc -z localhost "${PORT}" >/dev/null 2>&1; then
  nohup /usr/local/bin/npm run dev > "${LOG_FILE}" 2>&1 &
  for i in {1..40}; do
    if /usr/bin/nc -z localhost "${PORT}" >/dev/null 2>&1; then
      break
    fi
    sleep 0.2
  done
fi

# Abre no Google Chrome
if [ -d "/Applications/Google Chrome.app" ]; then
  /usr/bin/open -a "Google Chrome" "${URL}"
else
  /usr/bin/open "${URL}"
fi

echo "LingoPulse aberto no navegador (${URL})!"
