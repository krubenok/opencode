#!/usr/bin/env bash
# Run as the agent user in a persistent, private profile, outside the published logs.
set -euo pipefail
umask 077
unset OPENCODE_CONFIG_CONTENT
export OPENCODE_CONFIG="$(cd "$(dirname "$0")" && pwd)/copilot.json"
case "${XDG_DATA_HOME:-$HOME/.local/share}" in
  /logs|/logs/*) echo 'Use a private OpenCode profile outside Harbor artifacts.' >&2; exit 1;;
esac
case "${1:-check}" in
  login) exec "$(dirname "$0")/cli" auth login github-copilot --method device --answer deploymentType=github.com ;;
  check)
    models="$("$(dirname "$0")/cli" models)"
    for model in "${HAIKU_MODEL:-github-copilot/claude-haiku-5.5}" "${TERRA_MODEL:-github-copilot/gpt-6.1-terra}"; do
      [[ "$model" == github-copilot/* ]] && grep -Fxq -- "$model" <<<"$models" || {
        printf 'Cannot confirm %s. Check the signed-in Copilot catalog. No fallback.\n' "$model" >&2
        exit 1
      }
      printf '%s\n' "$model"
    done ;;
  *) echo "usage: $0 [login|check]" >&2; exit 2 ;;
esac
