#!/bin/zsh

export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin:$PATH"

PROJECT_DIR="/Users/maykellcosta/Documents/flash-card-app"
PORT=5173
URL="http://localhost:${PORT}"
LOG_FILE="${PROJECT_DIR}/data/server.log"

cd "${PROJECT_DIR}" || exit 1
mkdir -p "${PROJECT_DIR}/data"

# Verifica se a porta 5173 já está ativa
if ! nc -z localhost "${PORT}" >/dev/null 2>&1; then
  nohup /usr/local/bin/npm run dev > "${LOG_FILE}" 2>&1 &
  # Aguarda o servidor Vite subir (até 8 segundos)
  for i in {1..40}; do
    if nc -z localhost "${PORT}" >/dev/null 2>&1; then
      break
    fi
    sleep 0.2
  done
fi

# Abre no Google Chrome (ou navegador padrão caso o Chrome não seja encontrado)
if [ -d "/Applications/Google Chrome.app" ]; then
  open -a "Google Chrome" "${URL}"
else
  open "${URL}"
fi
