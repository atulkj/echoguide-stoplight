#!/bin/bash
# The tests of the downloadable Echo Stoplight release (the public echoguide-stoplight repository runs this; the main
# repository runs it too). Everything in tests/run_all.sh that does not need the website's built pages, its images,
# the usage counter or the real reports kept only in the main repository. Usage: bash tools/release/test-release.sh
set -e
cd "$(dirname "$0")/../.."
echo "== reference data is up to date with refdata.py / valvedata.py / inputs.py"
(cd calc && python3 -I refdata.py /tmp/reference.check.json >/dev/null) && cmp -s /tmp/reference.check.json calc/reference.json \
  || { echo "calc/reference.json is out of date"; exit 1; }
echo "== bookmarks are up to date with their sources"
rm -rf /tmp/bookmark.check && mkdir -p /tmp/bookmark.check && cp tools/bookmarklet/build.py tools/bookmarklet/*.js /tmp/bookmark.check/ && python3 -I /tmp/bookmark.check/build.py >/dev/null
for b in copy-for-echo-stoplight copy-for-echo-stoplight-iscv; do
  cmp -s /tmp/bookmark.check/$b.bookmark.txt tools/bookmarklet/$b.bookmark.txt || { echo "tools/bookmarklet/$b.bookmark.txt is out of date"; exit 1; }
done
echo "== grading spot checks";            node calc/test.js | head -1
echo "== hand-worked cases";              node calc/engine.test.js; node calc/valves.test.js; node calc/summary.test.js; node calc/freetext.test.js
echo "== Echo Stoplight";                  node calc/reporttext.test.js; node calc/treated-valves.test.js; node calc/othercalcs.test.js; node calc/corrections.test.js; node calc/grade-choice.test.js; node calc/matching.test.js; node calc/recalc-check.test.js; node calc/efstep.test.js; node tools/reader4/reader4.test.mjs; node tools/reader4/wrong.test.mjs; node tools/reader4/mix.test.mjs
echo "== reference cards";                 node tools/release/refcards.test.mjs
echo "== independent cut-off oracle";     python3 -I tests/oracle.py && node tests/bands.test.js
echo "== properties and random patients"; node tests/invariants.test.mjs
echo "== every flowchart combination";    node tests/flowcharts.test.js
if [ -f dist/SHA256SUMS.txt ]; then echo "== the release files match their checksums"; (cd dist && sha256sum -c --quiet SHA256SUMS.txt); fi
echo "RELEASE TESTS PASSED"
