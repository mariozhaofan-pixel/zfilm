#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f ".env" ]; then
  cp ".env.example" ".env"
  echo "[ZFilm] Created .env from .env.example. Please fill in your API keys."
fi

exec python3 scripts/bootstrap_dev.py "$@"
