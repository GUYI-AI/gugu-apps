# Codex: its global rules, the sessions of the last 7 days, and the rules of the folders those started in.
home="${CODEX_HOME:-$HOME/.codex}"
[ -f "$home/AGENTS.md" ] && printf 'global-rule\t%s\n' "$home/AGENTS.md"
recent=$(find "$home/sessions" -name '*.jsonl' -mtime -7 2>/dev/null)
[ -n "$recent" ] && printf '%s\n' "$recent" | awk '{ print "session\t" $0 }'
# Codex reads AGENTS.md from the repository root down to the folder it starts in; outside a repository, that folder only.
[ -n "$recent" ] && printf '%s\n' "$recent" | xargs grep -h -m1 -o '"cwd":"[^"]*"' | cut -d'"' -f4 | sort -u |
  while read -r dir; do
    [ -f "$dir/AGENTS.md" ] && printf 'folder-rule\t%s\n' "$dir/AGENTS.md"
    root=$dir
    while [ ! -e "$root/.git" ] && [ -n "$root" ]; do root=${root%/*}; done
    while [ -n "$root" ] && [ "$dir" != "$root" ]; do
      dir=${dir%/*}
      [ -f "$dir/AGENTS.md" ] && printf 'folder-rule\t%s\n' "$dir/AGENTS.md"
    done
  done
true
