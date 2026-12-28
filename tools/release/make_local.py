#!/usr/bin/env python3
"""Writes the clean audit release of EchoGuide into another folder (the echoguide-local repository).

    python3 -I tools/release/make_local.py /path/to/echoguide-local

The release is generated from this repository and never edited by hand: a fix is made here and the release is run
again. It holds only what a visitor to echoguide.ca and echoguide.ca/stoplight/ runs, plus the tests that use made-up
data. Left out: the two unlisted test pages, the private stats page, the real de-identified reports used as test data
(and the two tests that need them), and the history notes.

Every file is copied unchanged. The script then builds site/ inside the release, checks that every built file is identical to this repository's site/, runs the tests there, and writes
RELEASE.md and MANIFEST.sha256 (one SHA-256 checksum per file; check with: sha256sum -c MANIFEST.sha256).
"""
import hashlib, os, re, shutil, subprocess, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import standalone

here = os.path.dirname(os.path.abspath(__file__))
repo = os.path.dirname(os.path.dirname(here))
if len(sys.argv) != 2: sys.exit(__doc__)
dest = os.path.abspath(sys.argv[1])
run = lambda cmd, cwd=repo: subprocess.run(cmd, cwd=cwd, check=True, capture_output=True, text=True).stdout
if not os.path.isdir(os.path.join(dest, ".git")): sys.exit(dest + " is not a git repository")
if run(["git", "status", "--porcelain"]).strip(): sys.exit("Commit or discard the changes in this repository first: the release names the commit it came from.")

OUT = [  # tracked files that are not part of the release
    r"(^|/)CLAUDE\.md$", r"^\.claude/", r"^tests/notes_check\.py$",
    r"^README\.md$", r"^\.github/", r"^\.gitignore$", r"^site/",
    r"^src/stats\.html$",
    r"^tests/reports/", r"^tests/stoplight/(?!sample-(meas|text)\.txt$)", r"^calc/(structured|stoplight)\.test\.js$",
    r"^tools/reader-compare\.mjs$", r"^tools/make_", r"^tools/reader2/prep-",
    r"^tools/principles/",  # the check of EchoGuide's own principles, with the questions that are still open
    r"^calc/reader4/sources/", r"^tools/reader4/bench", r"^tests/reader-bench/",  # the built-in reader's working notes on its sources, and its scoring sentences
    r"^docs/(?!code-review-2026-12-05\.md$)",
]
files = [f for f in run(["git", "ls-files"]).split("\n") if f and not any(re.search(p, f) for p in OUT)]
# a second lock: private notes and real reports must never leave this repository, whatever OUT says
leak = [f for f in files if re.search(r"(^|/)(CLAUDE|AGENTS)[^/]*\.md$|^\.(?!prettier)|^docs/(changes|history|archive)/|^tests/reports/|^tests/stoplight/(?!sample-)|^tests/notes_check", f)]
if leak: sys.exit("These must not be released; add them to OUT: " + ", ".join(leak))

# start from an empty folder (the .git folder stays)
for name in os.listdir(dest):
    if name == ".git": continue
    p = os.path.join(dest, name)
    shutil.rmtree(p) if os.path.isdir(p) and not os.path.islink(p) else os.remove(p)

for f in files:
    os.makedirs(os.path.dirname(os.path.join(dest, f)) or dest, exist_ok=True)
    shutil.copy2(os.path.join(repo, f), os.path.join(dest, f))
shutil.copytree(os.path.join(repo, "site", "images"), os.path.join(dest, "site", "images"))
open(os.path.join(dest, ".gitignore"), "w").write("node_modules/\n__pycache__/\n")

# build the pages inside the release and compare them with this repository's
run(["python3", "-I", "src/build.py", "data/EchoGuide_References.xlsx", "."], cwd=dest)
built = []
for d, _, names in os.walk(os.path.join(dest, "site")):
    for n in names:
        rel = os.path.relpath(os.path.join(d, n), dest)
        built.append(rel)
        if rel == os.path.join("site", "_headers"): continue
        a, b = open(os.path.join(dest, rel), "rb").read(), open(os.path.join(repo, rel), "rb").read()
        if a != b: sys.exit("The release builds a different " + rel + " from this repository's: stopping.")
for bad in ("site/stoplight/physician", "site/stoplight/reading", "site/stats"):
    if os.path.exists(os.path.join(dest, bad)): sys.exit(bad + " should not be in the release")

# the tests, run inside the release
run(["npm", "ci", "--silent"], cwd=dest)  # the counter's one dependency (@netlify/blobs), needed by its test; not committed
t = subprocess.run(["bash", "tests/run_all.sh"], cwd=dest, capture_output=True, text=True)
if t.returncode or "ALL CALCULATOR TESTS PASSED" not in t.stdout: sys.exit("Tests failed inside the release:\n" + t.stdout[-3000:] + t.stderr[-2000:])
shutil.rmtree(os.path.join(dest, "tests", "generated"), ignore_errors=True)  # written by the tests, not part of the release
for junk in ("__pycache__",):
    for d, dirs, _ in os.walk(dest):
        if junk in dirs: shutil.rmtree(os.path.join(d, junk))

version = re.search(r'^VERSION = "([^"]+)"', open(os.path.join(repo, "src", "build.py")).read(), re.M).group(1)
commit = run(["git", "rev-parse", "HEAD"]).strip()
shutil.copy2(os.path.join(here, "README.local.md"), os.path.join(dest, "README.md"))
# the standalone pages (open as local files), and their browser test where Playwright is installed
# ECHOGUIDE_CONTACT=<address>: the feedback address shown in the standalone pages (an internal contact, for a copy an
# organization hosts itself); not set, the pages show EchoGuide's own address as the website does
contact = os.environ.get("ECHOGUIDE_CONTACT") or None
assert contact is None or re.fullmatch(r"[\w.+-]+@[\w-]+(\.[\w-]+)+", contact), "ECHOGUIDE_CONTACT must be an email address"
alone = standalone.build(dest, version, contact)
st = subprocess.run(["node", os.path.join(here, "standalone.test.mjs"), dest], capture_output=True, text=True)
if "Cannot find" in st.stderr and "playwright" in st.stderr: alone_note = "The browser test of the standalone pages was not run (Playwright is not installed here)."
elif st.returncode: sys.exit("The standalone pages failed their browser test:\n" + st.stdout + st.stderr[-1500:])
else: alone_note = "Browser test of the standalone pages opened as local files (`tools/release/standalone.test.mjs`): " + st.stdout.strip().split("\n")[-1] + "."
skipped = [l for l in t.stdout.split("\n") if l.startswith("(not run here")]
passed = [l for l in t.stdout.split("\n") if re.search(r"pass|PASSED|match", l)]
open(os.path.join(dest, "RELEASE.md"), "w").write(f"""# EchoGuide audit release: {version}

- Version: {version} (shown in the footer of each page)
- Generated on {datetime.date.today().isoformat()} by `tools/release/make_local.py` from commit `{commit}` of the main EchoGuide repository.
- {len(files)} source files copied, all unchanged.
- `site/` was built inside this release by `src/build.py`; every built page, script and data file is byte-for-byte the one in the main repository's `site/` for that commit.
- Checksums of every file: `MANIFEST.sha256` (check with `sha256sum -c MANIFEST.sha256`).

## Standalone pages

`standalone/` holds {", ".join("`" + a + "`" for a in alone)}: the same pages with their scripts inside the file, to open
without a web server (see README). {alone_note}

## Tests run inside this release

`bash tests/run_all.sh` passed. Its output:

```
{t.stdout.strip()}
```

## Tests not in this release

{chr(10).join("- " + l.strip("()") for l in skipped)}

These use real, de-identified echo reports (or code that is not in this release) and stay in the main repository, where they
were run and passed on the same commit before this release was made.
""")

# checksums of everything, last
out = []
for d, dirs, names in os.walk(dest):
    dirs[:] = sorted(x for x in dirs if x not in (".git", "node_modules"))
    for n in sorted(names):
        rel = os.path.relpath(os.path.join(d, n), dest)
        if rel == "MANIFEST.sha256": continue
        out.append(hashlib.sha256(open(os.path.join(dest, rel), "rb").read()).hexdigest() + "  " + rel)
open(os.path.join(dest, "MANIFEST.sha256"), "w").write("\n".join(sorted(out, key=lambda l: l[66:])) + "\n")
print(f"{version} from {commit[:7]}: {len(files)} source files, {len(built)} built files, {len(out)} checksums; tests passed ({len(skipped)} not run here)")
