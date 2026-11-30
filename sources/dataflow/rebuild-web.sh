#!/bin/sh
set -eu
bundle_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT
commit=2e95d40ad504a6b4ba9e71d335ad85e3b12a92b6
git clone --quiet https://github.com/OpenDCAI/DataFlow-WebUI.git "$work_dir"
git -C "$work_dir" checkout --quiet --detach "$commit"
git -C "$work_dir" apply "$bundle_dir/frontend.patch"
cd "$work_dir/frontend"
npx -y -p node@24 -p yarn@1 yarn install --frozen-lockfile
npx -y -p node@24 -p yarn@1 yarn build
python3 - "$work_dir/frontend/dist" "$bundle_dir/web" <<'PY'
from pathlib import Path
import re
import shutil
import sys

dist, target = map(Path, sys.argv[1:])
for path in dist.rglob("*.css"):
    css = path.read_text()
    css = re.sub(r'@font-face\s*\{[^{}]*url\(["\x27]?(?:https?:)?//[^{}]*\}', '', css)
    css = re.sub(r'url\(["\x27]?(?:https?:)?//[^)"\x27]+["\x27]?\)', 'none', css)
    path.write_text(css)
if target.is_dir():
    shutil.rmtree(target)
shutil.copytree(dist, target)
PY
