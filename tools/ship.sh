#!/usr/bin/env bash
# Quiet tests and a one-step push, so a task costs a few lines of output instead of a few hundred.
#   bash tools/ship.sh test                       run every test; prints one line (details only on a failure)
#   GH_TOKEN=<token> bash tools/ship.sh push "message"
#                                                 tests -> git add -A -> commit -> pull --rebase -> push to main; prints one line
#   DRY=1 ...                                     everything except the commit and push
# The token is only used for this one command (never stored in the repo) and is hidden from any output.
set -u
cd "$(dirname "$0")/.."
NAME="${GIT_USER_NAME:-gcalacdayjr}"; EMAIL="${GIT_USER_EMAIL:-gcalacdayjr@gmail.com}"
scrub() { sed -E 's#(x-access-token:)[^@]*@#\1<token>@#g; s#github_pat_[A-Za-z0-9_]+#<token>#g; s#ghp_[A-Za-z0-9]+#<token>#g'; }

quiet_tests() {
  local out; out=$(bash tools/tests/run-tests.sh 2>&1)
  if echo "$out" | grep -q "ALL PASSED"; then
    local suites checks
    suites=$(echo "$out" | grep -Ec '^[0-9]+ passed')
    checks=$(echo "$out" | grep -Eo '^[0-9]+ passed' | awk '{s+=$1} END {print s+0}')
    echo "tests: ALL PASSED ($suites suites, $checks checks)"; return 0
  fi
  echo "tests: FAILED"; echo "$out" | grep -E "FAIL|[1-9][0-9]* failed|over its budget|out of date|missing|SOME TESTS" | head -25; return 1
}

case "${1:-}" in
  test) quiet_tests ;;
  push)
    msg="${2:-}"
    [ -n "$msg" ] || { echo "usage: bash tools/ship.sh push \"commit message\"  (with GH_TOKEN set)"; exit 2; }
    [ -n "${GH_TOKEN:-}" ] || { echo "GH_TOKEN is not set: GH_TOKEN=<token> bash tools/ship.sh push \"message\""; exit 2; }
    quiet_tests || exit 1
    git add -A
    if git diff --cached --quiet; then echo "nothing to commit"; exit 0; fi
    files=$(git diff --cached --name-only | wc -l | tr -d ' ')
    [ "${DRY:-}" = "1" ] && { echo "dry run: would commit $files files"; git reset -q; exit 0; }
    git -c user.name="$NAME" -c user.email="$EMAIL" commit -qm "$msg" || { echo "commit failed"; exit 1; }
    repo=$(git remote get-url origin | sed -E 's#https://[^@]*@#https://#; s#^https://github.com/##')
    url="https://x-access-token:${GH_TOKEN}@github.com/${repo}"
    git -c user.name="$NAME" -c user.email="$EMAIL" pull --rebase -q "$url" main 2>&1 | scrub | tail -5
    if git push -q "$url" HEAD:main 2>&1 | scrub | tail -5 | grep -q .; then echo "push problem: see above"; exit 1; fi
    echo "pushed $(git rev-parse --short HEAD): $msg ($files files)"
    ;;
  *) echo "usage: bash tools/ship.sh test | push \"message\""; exit 2 ;;
esac
