#!/usr/bin/env bash
# Wrap the entire build, publish, capture and gate in one command.
# LOCK_DIR=work/.build.lock bash with_lock.sh ./build_and_gate.sh
set -eu
lock="${LOCK_DIR:-.build.lock}"
timeout="${LOCK_WAIT_SECONDS:-1200}"
[ "$#" -gt 0 ] || { echo "usage: LOCK_DIR=<dir> bash with_lock.sh <command> [args...]" >&2; exit 2; }
[[ "$timeout" =~ ^[0-9]+$ ]] || { echo "Set LOCK_WAIT_SECONDS to a nonnegative integer." >&2; exit 2; }
[[ "$lock" != -* && "$lock" != "/" ]] || { echo "Choose a dedicated lock directory." >&2; exit 2; }
mkdir -p "$(dirname "$lock")"
start=$SECONDS
until mkdir "$lock" 2>/dev/null; do
  if [ ! -d "$lock" ] || [ -L "$lock" ] || [ $((SECONDS - start)) -ge "$timeout" ]; then
    echo "Cannot acquire $lock. Check its owner before removing any stale lock." >&2
    exit 1
  fi
  sleep 1
done
# Only remove our own marker. An older build or an unrelated directory must never be deleted.
marker="$lock/owner-$$"
cleanup() {
  if [ -f "$marker" ]; then
    rm -f "$marker"
    rmdir "$lock" 2>/dev/null || true
  fi
}
trap cleanup EXIT
printf 'pid %s since %s\n' "$$" "$(date -u +%FT%TZ)" > "$marker"
"$@"
