# Claude Code: the rules and memory indexes a session starts with, the sessions of the last 7 days,
# the newest session of every folder, and where that folder is.
# Gugu runs Claude with its own config dir: the desktop's under ~/.gugu*, a gugu server's under ~/.gugu-server*, or
# under $GUGU_HOME, which the desktop hands the scripts it runs (a profile of its own keeps it there).
for root in "${CLAUDE_CONFIG_DIR:-$HOME/.claude}" "$HOME"/.rec/claude/accounts/*/config \
  "${GUGU_HOME:-$HOME/.gugu}"/agent-homes/claude/.claude \
  "$HOME"/.gugu*/agent-homes/claude/.claude "$HOME"/.gugu-server*/account/home/agent-homes/claude/.claude; do
  [ -f "$root/CLAUDE.md" ] && printf 'global-rule\t%s\n' "$root/CLAUDE.md"
  ls "$root"/projects/*/memory/MEMORY.md 2>/dev/null |
    awk '{ print "memory-index\t" $0; sub(/\/MEMORY\.md$/, ""); print "memory-folder\t" $0 }'
  all=$(find "$root/projects" -maxdepth 2 -name '*.jsonl' 2>/dev/null)
  [ -n "$all" ] || continue
  find "$root/projects" -maxdepth 2 -name '*.jsonl' -mtime -7 2>/dev/null | awk '{ print "session\t" $0 }'
  # One newest session per folder: sort them all by time once, keep the first of each directory.
  latest=$(printf '%s\n' "$all" | xargs ls -t | awk '{ dir = $0; sub(/\/[^\/]*$/, "", dir) } !seen[dir]++')
  printf '%s\n' "$latest" | awk '{ print "latest-session\t" $0 }'
  # A session records the folder it started in; the rules in that folder count too.
  printf '%s\n' "$latest" | xargs grep -h -m1 -o '"cwd":"[^"]*"' | cut -d'"' -f4 | sort -u |
    while read -r cwd; do
      [ -d "$cwd" ] && printf 'folder\t%s\n' "$cwd"
      for name in CLAUDE.md CLAUDE.local.md AGENTS.md; do
        [ -f "$cwd/$name" ] && printf 'folder-rule\t%s\n' "$cwd/$name"
      done
    done
done
