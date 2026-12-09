#!/bin/sh
set -eu

# Antigravity starts plugin hooks in the plugin root.
sheet="${PSTACK_MODELS_SHEET:-$HOME/.gemini/config/pstack-models.md}"
reader=./skills/setup-pstack/scripts/read-sheet.sh

# A sheet that cannot be decoded counts as missing, so injection stays on.
found=0
if [ -f "$sheet" ] && [ -r "$sheet" ] && normalized=$(sh "$reader" "$sheet"); then
  found=1
else
  normalized=
fi

# PSTACK_SESSION_HOOK=off or `session hook: off` drops the routing mandate
# while keeping valid saved role lines, since ~/.gemini/config/ sits behind
# Antigravity's system protection boundary and agents cannot read it directly.
off=0
if [ "${PSTACK_SESSION_HOOK:-}" = off ] || printf '%s\n' "$normalized" | grep -qx 'session hook: off'; then
  off=1
fi

printf '%s\n' "$normalized" | PSTACK_HOOKS=./hooks LC_ALL=C awk \
  -v found="$found" \
  -v off="$off" \
  -f ./hooks/json.awk \
  -f ./skills/setup-pstack/scripts/sheet.awk \
  -f ./hooks/agy-context.awk
