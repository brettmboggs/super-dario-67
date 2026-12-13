#!/usr/bin/env bash
# Work on the game with a model running on your own computer.
# Needs LM Studio (with its `lms` command) and the Codex CLI. Nothing is sent to a cloud model.
#
#   ./local-ai.sh                         chat with it
#   ./local-ai.sh "make the jump higher"  start with a request
#
# Settings go in .local-ai.env (not committed):
#   LOCAL_MODEL=name-from-lms-ls   required
#   LOCAL_CONTEXT=65536            tokens of context
#   LOCAL_GPU=0.4                  share of the model on the graphics card, or max
#   CODEX_EXTRA=(-c some=setting)  extra Codex options
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
CODEX_EXTRA=()
[ -f .local-ai.env ] && source ./.local-ai.env
LMS=$(command -v lms || echo "$HOME/.lmstudio/bin/lms")
[ -x "$LMS" ] || { echo "LM Studio's lms command was not found. Install LM Studio and open it once."; exit 1; }
command -v codex >/dev/null || { echo "Codex CLI was not found. Install it with: npm i -g @openai/codex"; exit 1; }
if [ -z "${LOCAL_MODEL:-}" ]; then echo "Pick a model below, then put LOCAL_MODEL=its-name in .local-ai.env"; "$LMS" ls; exit 1; fi
CONTEXT=${LOCAL_CONTEXT:-65536}

port() { "$LMS" server status 2>&1 | grep -oE 'port [0-9]+' | grep -oE '[0-9]+' || true; }
PORT=$(port)
if [ -z "$PORT" ]; then "$LMS" server start; PORT=$(port); fi
if ! "$LMS" ps 2>/dev/null | grep -q '^dario-ai '; then
  echo "Loading $LOCAL_MODEL. This takes a moment."
  "$LMS" load "$LOCAL_MODEL" -c "$CONTEXT" --gpu "${LOCAL_GPU:-max}" --parallel 1 --ttl 1800 --identifier dario-ai -y >/dev/null
fi
[ -d node_modules ] || npm install

before=$(cat src/* | sha1sum)
codex "$@" -m dario-ai -s workspace-write \
  -c model_provider=dario_local \
  -c "model_providers.dario_local={name=\"LM Studio\", base_url=\"http://localhost:$PORT/v1\", wire_api=\"responses\"}" \
  -c model_context_window="$CONTEXT" "${CODEX_EXTRA[@]}" || true

# The sandbox blocks the test browser, so play the game here instead.
if [ "$before" != "$(cat src/* | sha1sum)" ]; then
  echo; echo "The game changed. Running the playtests..."
  if npm test; then echo "All good. Open super-dario-67.html to try it."; else echo "The playtests failed. Run this again and paste in the error, or undo with: git restore ."; exit 1; fi
fi
