# Codex: its global rules, the sessions of the last 7 days, each with the folder it started in, every folder a session
# started in that is still there, and the rules a session there starts with.
# Gugu runs Codex with its own home: the desktop's under ~/.gugu*, a gugu server's under ~/.gugu-server*, or under
# $GUGU_HOME, which the desktop hands the scripts it runs (a profile of its own keeps it there).
homes() {
  for home in "${CODEX_HOME:-$HOME/.codex}" "${GUGU_HOME:-$HOME/.gugu}"/agent-homes/codex/.codex "$HOME"/.gugu*/agent-homes/codex/.codex "$HOME"/.gugu-server*/account/home/agent-homes/codex/.codex; do
    [ -d "$home" ] && printf '%s\n' "$home"
  done | awk '!seen[$0]++'
}
sessions() { homes | while read -r home; do find "$home/sessions" -name 'rollout-*.jsonl' "$@" 2>/dev/null; done; }
homes | while read -r home; do [ -f "$home/AGENTS.md" ] && printf 'global-rule\t%s\n' "$home/AGENTS.md"; done
# A session's first line names the folder it started in, near its start: "file<TAB>folder" for every session.
# @@@codex-head-only - that line is ~20 KB of instructions with the folder in its first few hundred bytes; reading only
# 2 KB of each file (one `head`, /dev/null first so it always prints the file names) keeps a cold first run of 10k
# sessions inside the host's 20 s, where grep read every whole line.
all=$(sessions | tr '\n' '\0' | xargs -0 head -c 2048 /dev/null 2>/dev/null |
  awk '/^==> .* <==$/ { file = substr($0, 5, length($0) - 8); next }
    file != "" { i = index($0, "\"cwd\":\""); if (i) { rest = substr($0, i + 7); j = index(rest, "\""); if (j) {
      cwd = substr(rest, 1, j - 1)
      # JSON doubles the backslashes in a Windows path. Keep the drive letter for Claude project keys.
      if (cwd ~ /^[A-Za-z]:/) gsub(/\\\\/, "/", cwd)
      print file "\t" cwd
    } } file = "" }')
[ -n "$all" ] || exit 0
# The third column is the folder a row belongs to (stats.sh passes it on).
{ sessions -mtime -7; printf '%s\n' "$all"; } | awk -F'\t' 'NF == 1 { recent[$1]; next } $1 in recent { print "session\t" $0 }'
# Codex reads AGENTS.md from the repository root down to the folder it starts in; outside a repository, that folder only.
printf '%s\n' "$all" | cut -f2 | sort -u |
  while read -r dir; do
    # @@@codex-no-newest - no newest-session row per folder: stats.sh would search each whole session file for Claude's
    # token counts, which a Codex session never has (a machine with 10k sessions ran past the host's 20 s limit).
    [ -d "$dir" ] || continue
    printf 'folder\t%s\t%s\n' "$dir" "$dir"
    [ -f "$dir/AGENTS.md" ] && printf 'folder-rule\t%s\n' "$dir/AGENTS.md"
    root=$dir
    while [ -n "$root" ] && [ ! -e "$root/.git" ]; do
      # A drive root or a relative name without a slash has no further parent.
      [[ "$root" == */* ]] || { root=; break; }
      root=${root%/*}
    done
    while [ -n "$root" ] && [ "$dir" != "$root" ]; do
      dir=${dir%/*}
      [ -f "$dir/AGENTS.md" ] && printf 'folder-rule\t%s\n' "$dir/AGENTS.md"
    done
  done
true
