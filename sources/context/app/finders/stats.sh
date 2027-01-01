# Context's own counting, joined after every finder script, in this one place: bytes, lines, characters,
# the day it last changed, and what a new session starts with. A finder may add a third column, the folder a session
# started in or the folder itself (Codex keeps that inside the file, not in its path); it is passed on as an eighth.
# Git Bash: starting wc and date per file can exhaust the entire check on a few folders.
# Use the bundled GNU awk for the whole stream. Only the shell expands memory-folder globs.
case "$OSTYPE" in cygwin*|msys*)
  sort -u | while IFS=$'\t' read -r kind file folder; do
    if [ "$kind" = memory-folder ]; then
      for note in "$file"/*.md; do
        [ ! -f "$note" ] || printf 'memory-item\t%s\t%s\n' "$note" "$file"
      done
    fi
    printf '%s\t%s\t%s\n' "$kind" "$file" "$folder"
  done | LC_ALL=C.UTF-8 awk '
    @load "filefuncs"
    BEGIN { FS = OFS = "\t"; BINMODE = 3 }
    NF >= 2 && stat($2, info, 1) == 0 {
      kind = $1; file = $2; folder = $3
      if (kind == "memory-item") { count[folder]++; total[folder] += info["size"]; next }
      bytes = info["size"]; lines = chars = tokens = "-"
      if (kind == "memory-folder") { bytes = total[file] + 0; lines = count[file] + 0 }
      else if (info["type"] == "directory") bytes = 0
      else if (file ~ /\.md$/) {
        lines = chars = 0
        while ((getline line < file) > 0) { lines += (RT != ""); chars += length(line RT) }
        close(file)
      } else if (kind == "latest-session") {
        while ((getline line < file) > 0) {
          if (match(line, /"input_tokens":([0-9]+),"cache_creation_input_tokens":([0-9]+),"cache_read_input_tokens":([0-9]+)/, m)) {
            tokens = m[1] + m[2] + m[3]; break
          }
        }
        close(file)
      }
      print kind, file, bytes, lines, chars, strftime("%F", info["mtime"]), tokens (folder != "" ? OFS folder : "")
    }'
  exit $?
esac
# Characters need a UTF-8 locale: C.UTF-8, else en_US.UTF-8, else "?" (bytes are never passed off as characters).
utf8=$(locale -a 2>/dev/null | grep -i -x -E 'C\.utf-?8' | head -1)
[ -n "$utf8" ] || utf8=$(locale -a 2>/dev/null | grep -i -x -E 'en_US\.utf-?8' | head -1)
tab=$(printf '\t')
sort -u | while IFS=$tab read -r kind file folder; do
  # A folder: named only, except a memory folder, counted as how many .md files it holds and their bytes together.
  if [ -d "$file" ]; then
    bytes=0; count=-
    [ "$kind" = memory-folder ] && bytes=$(($(cat "$file"/*.md 2>/dev/null | wc -c))) && count=$(($(ls "$file" | grep -c '\.md$')))
    printf '%s\t%s\t%s\t%s\t-\t%s\t-%s\n' "$kind" "$file" "$bytes" "$count" "$(date -r "$file" +%F)" "${folder:+$tab$folder}"
    continue
  fi
  [ -f "$file" ] || continue
  lines=-; chars=-; tokens=-
  case "$file" in *.md) lines=$(($(wc -l < "$file"))); chars=?; [ -n "$utf8" ] && chars=$(($(LC_ALL=$utf8 wc -m < "$file"))) ;; esac
  # The tokens of the first answer in a folder's newest session: what a new session holds before any work.
  [ "$kind" = latest-session ] && tokens=$(grep -m1 -o '"input_tokens":[0-9]*,"cache_creation_input_tokens":[0-9]*,"cache_read_input_tokens":[0-9]*' "$file" | tr -c '0-9\n' ' ' | awk '{ print $1 + $2 + $3 }')
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s%s\n' "$kind" "$file" "$(($(wc -c < "$file")))" "$lines" "$chars" "$(date -r "$file" +%F)" "${tokens:--}" "${folder:+$tab$folder}"
done
