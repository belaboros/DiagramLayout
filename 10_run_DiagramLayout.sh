#!/usr/bin/env bash
# Builds and starts the layout-tester app with the layered environment (ADR-0012). Ctrl+C stops it.
#
# Usage: ./10_run_DiagramLayout.sh [<start folder>]
# The tester shows only files under the start folder. Without an argument this is LAYOUT_TESTER_ROOT,
# or this repo if that is not set. All settings (port, start folder, browser) come from
# apps/layout-tester/.env and the root .env; see apps/layout-tester/.env.example.
set -euo pipefail

if [ $# -gt 1 ] || [[ "${1:-}" == -* ]]; then
  echo "Usage: $0 [<start folder>]" >&2
  exit 64
fi

if [ $# -eq 1 ]; then
  [ -d "$1" ] || { echo "$0: $1 is not a folder" >&2; exit 64; }
  LAYOUT_TESTER_ROOT="$(CDPATH='' cd -- "$1" && pwd)"
  export LAYOUT_TESTER_ROOT
fi

cd "$(dirname "${BASH_SOURCE[0]}")"

if [ ! -d node_modules ]; then
  npm ci
fi

exec tools/env/with-env.sh layout-tester -- npm start -w apps/layout-tester
