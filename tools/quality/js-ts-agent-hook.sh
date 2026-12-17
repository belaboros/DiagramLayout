#!/usr/bin/env bash
# Claude Code PostToolUse hook for js-ts (ADR-0021 layer 0, ADR-1004): Prettier check and ESLint on
# the edited file. Exits 2 with the findings, or with the install command when the tools are missing.
set -uo pipefail
root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
file=$(jq -r '.tool_input.file_path // empty' 2>/dev/null)
[[ "$file" =~ \.[cm]?[jt]sx?$ ]] || exit 0
[ -f "$file" ] || exit 0

# Only files of this project (real paths, so /tmp and /private/tmp are the same), and not the
# template's reference copies in .claude/, which the gate never checks.
real_root=$(cd "$root" && pwd -P) || exit 2
real_file="$(cd "$(dirname "$file")" && pwd -P)/$(basename "$file")"
case "$real_file" in
  "$real_root"/.claude/*|"$real_root"/node_modules/*) exit 0 ;;
  "$real_root"/*) ;;
  *) exit 0 ;;
esac

cd "$real_root" || exit 2
for t in prettier eslint; do
  if [ ! -x "node_modules/.bin/$t" ]; then
    echo "js-ts gate tool missing: node_modules/.bin/$t. Run at the repo root: npm ci" >&2; exit 2
  fi
done
fmt=$(node_modules/.bin/prettier --check "$real_file" 2>&1); f=$?
lint=$(node_modules/.bin/eslint "$real_file" 2>&1); l=$?
if [ $f -ne 0 ] || [ $l -ne 0 ]; then
  printf 'js-ts checks failed on %s:\n%s\n%s\n' "$file" "$fmt" "$lint" >&2; exit 2
fi
exit 0
