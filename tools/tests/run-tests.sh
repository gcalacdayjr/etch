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

echo "== app shell ids used by the scripts =="
for id in appView appTitle headerLogo1 headerAvatar displayUserName menu-dashboard menu-quotations bottomNavContainer fabMenu fabBtn fabIcon dashboardView quotationsView dashProjectsContainer adminDashboard agentDashboard dashNetIncome agentGrossShare ledgerModal ledgerBottomNav ledgerNavPrev ledgerNavNext ledgerNavCounter ledgerFAB accountMenu menuAvatar menuName menuUsername menuEmail menuSigStatus logoUploadSection dockAvatar dock-profile dock-soa fabScrim dashFilterBtn dashFilterBadge dashCount dashGrossRev dashProjExp dashFixedCosts topNetProfit ledgerNetProfitLabel totalCashBal unpaidBal; do
  grep -q "id=\"$id\"" Agent/index.html || { echo "FAIL index.html lost id=\"$id\" (scripts depend on it)"; fail=1; }
done

for id in dashFilterModal dashCustomerFilter dashStartDate dashEndDate; do
  grep -q "id=\"$id\"" Agent/js/components.js || { echo "FAIL components.js lost id=\"$id\" (dashboard filters depend on it)"; fail=1; }
done

echo "== no native dialogs =="
if grep -nE "\\b(alert|confirm|prompt)\\(" Agent/js/*.js | grep -v "Agent/js/feedback.js"; then
  echo "FAIL native alert/confirm/prompt found: use toast(), confirmAction(), askPassword()"; fail=1
fi

echo "== unit =="
node tools/tests/unit.test.mjs || fail=1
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
fi

if [ $fail -eq 0 ]; then echo "ALL PASSED"; else echo "SOME TESTS FAILED"; fi
exit $fail
