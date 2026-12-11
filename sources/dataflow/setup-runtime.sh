#!/bin/sh
set -eu
program_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
runtime="$HOME/.cache/gugu-dataflow/.venv"
command -v uv >/dev/null || { printf '%s\n' 'Install uv, then rerun this script.' >&2; exit 1; }
[ -x "$runtime/bin/python" ] || uv venv --python 3.12 "$runtime"
uv pip install --python "$runtime/bin/python" -r "$program_dir/requirements.txt"
# The canvas's own first request, answered once here: it proves the program works and leaves its compiled files behind,
# so the first open does not run into the 60 s a page waits.
printf '%s\n' 'Starting DataFlow once to check it...'
data=$(mktemp -d)
trap 'rm -rf "$data"' EXIT
answer=$(printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"webui_request","arguments":{"method":"GET","path":"/api/v1/operators/"},"_meta":{"gugu/caller":"app"}}}' |
  GUGU_EXTENSION_DATA_DIR="$data" sh "$program_dir/run-dataflow")
case $answer in
  *'"status": 200'*) printf '%s\n' 'DataFlow is ready. Reopen the canvas.' ;;
  *) printf 'DataFlow did not start: %.500s\n' "$answer" >&2; exit 1 ;;
esac
