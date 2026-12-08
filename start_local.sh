#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ -x ".venv/bin/python" ]; then
  PY_CMD=".venv/bin/python"
else
  PY_CMD="python3"
fi

exec "$PY_CMD" start_workbench.py "$@"
