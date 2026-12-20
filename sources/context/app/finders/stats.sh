# Context's own counting, joined after every finder script, in this one place: bytes, lines, characters,
# the day it last changed, and what a new session starts with. A finder may add a third column, the folder a session
# started in or the folder itself (Codex keeps that inside the file, not in its path); it is passed on as an eighth.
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
