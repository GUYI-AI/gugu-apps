#!/bin/sh
set -eu
program_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
runtime="$HOME/.cache/gugu-dataflow/.venv"
command -v uv >/dev/null || { printf '%s\n' 'Install uv, then rerun this script.' >&2; exit 1; }
[ -x "$runtime/bin/python" ] || uv venv --python 3.12 "$runtime"
uv pip install --python "$runtime/bin/python" -r "$program_dir/requirements.txt"
