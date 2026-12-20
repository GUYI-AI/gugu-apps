# Codex: its global rules, the sessions of the last 7 days and the newest session of every folder, each with the
# folder it started in, that folder, and the rules a session there starts with.
# Gugu runs Codex with its own home: the desktop's under ~/.gugu*, a gugu server's under ~/.gugu-server*, or under
# $GUGU_HOME, which the desktop hands the scripts it runs (a profile of its own keeps it there).
homes() {
  for home in "${CODEX_HOME:-$HOME/.codex}" "${GUGU_HOME:-$HOME/.gugu}"/agent-homes/codex/.codex "$HOME"/.gugu*/agent-homes/codex/.codex "$HOME"/.gugu-server*/account/home/agent-homes/codex/.codex; do
    [ -d "$home" ] && printf '%s\n' "$home"
  done | awk '!seen[$0]++'
}
sessions() { homes | while read -r home; do find "$home/sessions" -name 'rollout-*.jsonl' "$@" 2>/dev/null; done; }
homes | while read -r home; do [ -f "$home/AGENTS.md" ] && printf 'global-rule\t%s\n' "$home/AGENTS.md"; done
# A session's file is named for the time it started, and its first line names the folder it started in:
# "file<TAB>folder" for every session, newest first.
all=$(sessions | tr '\n' '\0' | xargs -0 grep -H -m1 -o '"cwd":"[^"]*"' 2>/dev/null |
  awk '{ i = index($0, ":\"cwd\":\""); file = substr($0, 1, i - 1); cwd = substr($0, i + 8); sub(/"$/, "", cwd) }
    i && !seen[file]++ { n = split(file, part, "/"); print part[n] "\t" file "\t" cwd }' | sort -r | cut -f2-)
[ -n "$all" ] || exit 0
# The third column is the folder a session belongs to (stats.sh passes it on).
{ sessions -mtime -7; printf '%s\n' "$all"; } | awk -F'\t' 'NF == 1 { recent[$1]; next } $1 in recent { print "session\t" $0 }'
printf '%s\n' "$all" | awk -F'\t' '!seen[$2]++ { print "latest-session\t" $0 }'
# Codex reads AGENTS.md from the repository root down to the folder it starts in; outside a repository, that folder only.
printf '%s\n' "$all" | cut -f2 | sort -u |
  while read -r dir; do
    [ -d "$dir" ] && printf 'folder\t%s\n' "$dir"
    [ -f "$dir/AGENTS.md" ] && printf 'folder-rule\t%s\n' "$dir/AGENTS.md"
    root=$dir
    while [ ! -e "$root/.git" ] && [ -n "$root" ]; do root=${root%/*}; done
    while [ -n "$root" ] && [ "$dir" != "$root" ]; do
      dir=${dir%/*}
      [ -f "$dir/AGENTS.md" ] && printf 'folder-rule\t%s\n' "$dir/AGENTS.md"
    done
  done
true
