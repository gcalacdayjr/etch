#!/usr/bin/env bash
# One command runs everything: bash tools/tests/run-tests.sh
# Checks: JS syntax, files referenced by index.html / sw.js exist, unit + mocked-Worker tests.
set -u
cd "$(dirname "$0")/../.."
fail=0

echo "== syntax =="
while IFS= read -r f; do
  if ! node --check "$f" >/tmp/etch_syntax.err 2>&1; then
    echo "FAIL syntax: $f"; head -3 /tmp/etch_syntax.err; fail=1
  fi
done < <(find Agent ai-messenger-bot -name '*.js' -not -path '*/node_modules/*')

echo "== file references =="
for s in $(grep -o 'src="js/[^"]*"' Agent/index.html | sed 's/src="//;s/"//'); do
  [ -f "Agent/$s" ] || { echo "FAIL index.html references missing file: $s"; fail=1; }
done
for s in $(grep -o "'/js/[^']*'" Agent/sw.js | tr -d "'"); do
  [ -f "Agent$s" ] || { echo "FAIL sw.js caches missing file: $s"; fail=1; }
done
grep -q "CACHE_NAME = 'etch-system-v[0-9]*'" Agent/sw.js || { echo "FAIL sw.js CACHE_NAME missing or malformed"; fail=1; }

echo "== unit =="
node tools/tests/unit.test.mjs || fail=1
echo "== auth + access rules =="
node tools/tests/auth.test.mjs || fail=1

if [ $fail -eq 0 ]; then echo "ALL PASSED"; else echo "SOME TESTS FAILED"; fi
exit $fail
