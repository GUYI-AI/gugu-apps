# Check this user's configured, standalone and managed Claude profiles.
# Deduplicate aliases before looking for projects. No machine or account name is required.
for candidate in "${CLAUDE_CONFIG_DIR:-$HOME/.claude}" "$HOME/.claude" "$HOME/.claudr" \
  "${XDG_DATA_HOME:-$HOME/.local/share}/ccr-home/.claudr" "$HOME/.server-claude/.claudr" \
  "$HOME"/.rec/claude/accounts/*/config "${GUGU_HOME:-$HOME/.gugu}"/agent-homes/claude/.claude \
  "$HOME"/.gugu*/agent-homes/claude/.claude "$HOME"/.gugu-server*/account/home/agent-homes/claude/.claude; do
  [ -d "$candidate" ] && (CDPATH=; cd -P -- "$candidate" && pwd -P)
done | awk '!seen[$0]++' | while IFS= read -r root; do
  [ ! -f "$root/CLAUDE.md" ] || printf 'global-rule\t%s\n' "$root/CLAUDE.md"
  [ -d "$root/projects" ] || continue
  for index in "$root"/projects/*/memory/MEMORY.md; do
    [ ! -f "$index" ] || printf 'memory-index\t%s\nmemory-folder\t%s\n' "$index" "${index%/*}"
  done
  find "$root/projects" -mindepth 2 -maxdepth 2 -type f -name '*.jsonl' -mtime -7 -print 2>/dev/null |
    awk '{ print "session\t" $0 }'
  # Each project contributes one sample, even when it has no recent sessions.
  latest=$(for project in "$root"/projects/*; do
    [ -d "$project" ] || continue
    newest=
    for file in "$project"/*.jsonl; do
      [ -f "$file" ] && { [ -z "$newest" ] || [ "$file" -nt "$newest" ]; } && newest=$file
    done
    [ -z "$newest" ] || printf '%s\n' "$newest"
  done)
  [ -n "$latest" ] || continue
  printf '%s\n' "$latest" | awk '{ print "latest-session\t" $0 }'
  printf '%s\n' "$latest" | tr '\n' '\0' | xargs -0 grep -h -m1 -o '"cwd":"[^"]*"' | cut -d'"' -f4 |
    sed -E '/^[A-Za-z]:/s@\\\\@/@g' | sort -u |
    while IFS= read -r cwd; do
      [ -d "$cwd" ] && printf 'folder\t%s\n' "$cwd"
      for name in CLAUDE.md CLAUDE.local.md AGENTS.md; do
        [ ! -f "$cwd/$name" ] || printf 'folder-rule\t%s\n' "$cwd/$name"
      done
    done
done
true
