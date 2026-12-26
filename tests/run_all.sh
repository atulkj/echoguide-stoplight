#!/bin/bash
# Runs every calculator test. Usage: bash tests/run_all.sh   (from the repo root)
set -e
cd "$(dirname "$0")/.."
if [ -d .claude/rules ]; then echo "== the notes Claude works from"; python3 -I tests/notes_check.py; fi # not in the release copies
[ -d node_modules/@netlify/blobs ] || [ ! -e tools/stats-fn.test.mjs ] || { echo "Run npm ci first: without it the tests stop half way."; exit 1; }
echo "== reference data is up to date with refdata.py / valvedata.py / inputs.py"
(cd calc && python3 -I refdata.py /tmp/reference.check.json >/dev/null) && cmp -s /tmp/reference.check.json calc/reference.json \
  || { echo "calc/reference.json is out of date: run (cd calc && python3 -I refdata.py reference.json)"; exit 1; }
echo "== the built site (site/) is up to date with its sources"
rm -rf /tmp/site.check && mkdir -p /tmp/site.check/site && ln -s "$PWD/site/images" /tmp/site.check/site/images \
  && python3 -I src/build.py data/EchoGuide_References.xlsx /tmp/site.check >/dev/null
diff -rq --exclude=images /tmp/site.check/site site \
  || { echo "site/ is out of date: run python3 -I src/build.py data/EchoGuide_References.xlsx ."; exit 1; }
echo "== bookmarks are up to date with their sources"
rm -rf /tmp/bookmark.check && mkdir -p /tmp/bookmark.check && cp tools/bookmarklet/build.py tools/bookmarklet/*.js /tmp/bookmark.check/ && python3 -I /tmp/bookmark.check/build.py >/dev/null
for b in copy-for-echo-stoplight copy-for-echo-stoplight-iscv; do
  cmp -s /tmp/bookmark.check/$b.bookmark.txt tools/bookmarklet/$b.bookmark.txt \
    || { echo "tools/bookmarklet/$b.bookmark.txt is out of date: run python3 -I tools/bookmarklet/build.py"; exit 1; }
done
# Tests that need files the audit release leaves out (real de-identified reports, the physician page)
# run only where those files are.
opt() { if [ -e "$2" ]; then node "$1"; else echo "(not run here: $1 needs $2, which this release leaves out)"; fi; }
echo "== grading spot checks";            node calc/test.js | head -1
echo "== hand-worked cases";              node calc/engine.test.js; node calc/valves.test.js; node calc/summary.test.js; opt calc/structured.test.js tests/reports; node calc/freetext.test.js
echo "== Echo Stoplight";                  opt calc/stoplight.test.js tests/stoplight/v1-readings.json; node calc/reporttext.test.js; node calc/treated-valves.test.js; node calc/othercalcs.test.js; node calc/corrections.test.js; opt calc/grade-choice.test.js calc/grade-choice.js; node calc/matching.test.js; node calc/recalc-check.test.js; node tools/reader2/reader2.test.mjs; node tools/reader2/wrong.test.mjs; node tools/release/refcards.test.mjs; node calc/diasteps.test.js; node calc/efstep.test.js; node tools/stats-fn.test.mjs
if [ -e calc/reader4 ]; then # the built-in reader V4, on the reading test page only: the releases leave it out
echo "== built-in reader V4 (reading test page)"
python3 -I tools/reader4/build-text.py /tmp/reporttext.check.js && cmp -s /tmp/reporttext.check.js calc/reader4/reporttext.js \
  || { echo "calc/reader4/reporttext.js is out of date: run python3 -I tools/reader4/build-text.py"; exit 1; }
node tools/reader4/reader4.test.mjs; node tools/reader4/mix.test.mjs; node tools/reader4/mix.test.mjs 2400 1 2; node tools/reader4/bench.test.mjs
for t in stoplight treated-valves corrections grade-choice matching; do node -r ./tools/reader4/swap.cjs calc/$t.test.js; done
fi
echo "== independent cut-off oracle";     python3 -I tests/oracle.py && node tests/bands.test.js
echo "== properties and random patients"; node tests/invariants.test.mjs
echo "== every flowchart combination";    node tests/flowcharts.test.js
if [ -e tools/principles ]; then # the releases leave it out
echo "== the answers Atul approved, and the shared principles"
node tools/principles/check.js --allow-open > /tmp/principles.check.txt || { cat /tmp/principles.check.txt; exit 1; }
head -4 /tmp/principles.check.txt
fi
echo "ALL CALCULATOR TESTS PASSED"
