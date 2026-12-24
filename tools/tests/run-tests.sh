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
done < <(find Agent ai-messenger-bot www -name '*.js' -not -path '*/node_modules/*')

# the shared Apps Script is .gs, which node does not know: check a .js copy
cp shared/gas/code.gs /tmp/etch_gas_check.js && { node --check /tmp/etch_gas_check.js || { echo "FAIL syntax: shared/gas/code.gs"; fail=1; }; }

echo "== file references =="
for s in $(grep -o 'src="js/[^"]*"' Agent/index.html | sed 's/src="//;s/"//'); do
  [ -f "Agent/$s" ] || { echo "FAIL index.html references missing file: $s"; fail=1; }
done
for s in $(grep -o "'/js/[^']*'" Agent/sw.js | tr -d "'"); do
  [ -f "Agent$s" ] || { echo "FAIL sw.js caches missing file: $s"; fail=1; }
done
idx=$(grep -o 'src="js/[^"]*"' Agent/index.html | sed 's/src="//;s/"//' | sort)
swl=$(grep -o "'/js/[^']*'" Agent/sw.js | tr -d "'" | sed 's#^/##' | sort)
[ "$idx" = "$swl" ] || { echo "FAIL sw.js CORE_ASSETS and the scripts in index.html differ (update sw.js and bump CACHE_NAME)"; diff <(echo "$idx") <(echo "$swl"); fail=1; }
grep -q "CACHE_NAME = 'etch-system-v[0-9]*'" Agent/sw.js || { echo "FAIL sw.js CACHE_NAME missing or malformed"; fail=1; }

echo "== file size budget (keeps files small enough to read cheaply) =="
check_size() { # path limit_bytes
  local sz; sz=$(wc -c < "$1"); if [ "$sz" -gt "$2" ]; then echo "FAIL $1 is $sz bytes, over its budget of $2: split it by feature (see CLAUDE.md section 3)"; fail=1; fi
}
while IFS= read -r f; do check_size "$f" 24000; done < <(find Agent/js -name '*.js')
check_size Agent/index.html 40000
check_size CLAUDE.md 9500   # read at the start of every task: keep it short, put detail in docs/
check_size README.md 5000
check_size Agent/styles.css 40000
check_size Agent/worker/URL_API.js 76000   # temporary allowance: split pending (needs the deploy method decided; see CODE-1)

echo "== code map up to date =="
node tools/codemap.mjs --check || fail=1

echo "== one-function reader works =="
node tools/fn.mjs DashboardManager.switchTab | grep -q "switchTab(status)" || { echo "FAIL tools/fn.mjs could not print DashboardManager.switchTab"; fail=1; }

echo "== no native dialogs =="
if grep -nE "\\b(alert|confirm|prompt)\\(" Agent/js/*.js | grep -v "Agent/js/feedback.js"; then
  echo "FAIL native alert/confirm/prompt found: use toast(), confirmAction(), askPassword()"; fail=1
fi

echo "== unit =="
node tools/tests/unit.test.mjs || fail=1
echo "== shared Apps Script file service =="
node tools/tests/gas.test.mjs || fail=1

echo "== database migrations (real SQL in SQLite) =="
NODE_NO_WARNINGS=1 node tools/tests/migrations.test.mjs || fail=1
node tools/seed-catalog.mjs --check || fail=1

echo "== public website Worker: quote requests =="
node tools/tests/inquiry.test.mjs || fail=1

echo "== public website Worker: catalog and logo reads =="
node tools/tests/www-api.test.mjs || fail=1

echo "== inquiries inbox: Worker actions on real SQL =="
NODE_NO_WARNINGS=1 node tools/tests/inquiries.test.mjs || fail=1

echo "== website manager: Worker actions on real SQL + end to end with the public catalog =="
NODE_NO_WARNINGS=1 node tools/tests/website-admin.test.mjs || fail=1

echo "== refresh keeps you signed in (real screens + real Worker + real SQL) =="
NODE_NO_WARNINGS=1 node tools/tests/refresh.test.mjs || fail=1

echo "== deploy config files (names, shared database, published folders) =="
node tools/tests/deploy-config.test.mjs || fail=1

echo "== lookup tools (q.mjs, ship.sh) =="
node tools/tests/tools.test.mjs || fail=1

echo "== auth + access rules =="
node tools/tests/auth.test.mjs || fail=1

echo "== UI behaviour (jsdom) =="
if [ ! -d tools/tests/node_modules/jsdom ]; then
  echo "installing test dependencies (jsdom) ..."
  (cd tools/tests && npm install --no-audit --no-fund >/dev/null 2>&1) || { echo "FAIL could not install jsdom (needs internet once)"; fail=1; }
fi
if [ -d tools/tests/node_modules/jsdom ]; then
  node tools/tests/ui.test.mjs || fail=1
  node tools/tests/shell.test.mjs || fail=1
  echo "== inquiries tab and detail screen (jsdom) =="
  node tools/tests/inquiries-ui.test.mjs || fail=1
  echo "== website manager screens (jsdom) =="
  node tools/tests/website-ui.test.mjs || fail=1
  echo "== public website (pages, catalog, search, form, speed budget) =="
  node tools/tests/www.test.mjs || fail=1
  echo "== public website with live data (loader, fallback, logo, referrers) =="
  node tools/tests/www-live.test.mjs || fail=1
  echo "== structure (scripts load, globals, ids, inline handlers) =="
  node tools/tests/surface.test.mjs || fail=1
fi

if [ $fail -eq 0 ]; then echo "ALL PASSED"; else echo "SOME TESTS FAILED"; fi
exit $fail
