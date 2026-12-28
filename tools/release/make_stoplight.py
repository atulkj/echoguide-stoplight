#!/usr/bin/env python3
"""Writes the downloadable Echo Stoplight release into the public echoguide-stoplight repository (Atul, Dec 12, 2026:
"releases go to a new repo: echoguide-stoplight"; Stoplight only, the main page stays online).

    python3 -I tools/release/make_stoplight.py /path/to/echoguide-stoplight [--preview]

Generated, never edited by hand: a fix is made here and the release is made again. It writes there:
  - the source, copied unchanged (the files of the audit release, without the website's built pages, its ASE images,
    the server functions and the usage counter's test);
  - dist/: the files of the download: echo-stoplight.html (the built Stoplight page with every script inside it, its
    own Content-Security-Policy, no usage counter, and EchoGuide's reference cards in place of the ASE images),
    privacy.html, README.txt, TERMS.txt, CHANGELOG.md, LICENSE, NOTICE and SHA256SUMS.txt;
  - README.md, LICENSE, NOTICE, RELEASE_NOTES.md (the release's notes), VERSION and the two GitHub workflows.
It then runs tools/release/test-release.sh there and the browser test of dist/ (where Playwright is installed).
--preview: allowed with uncommitted changes here (the commit is then marked "uncommitted"); for screenshots only.
The website's tests (bash tests/run_all.sh) must pass here before a release.
"""
import base64, hashlib, html as H, json, os, re, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import standalone

here = os.path.dirname(os.path.abspath(__file__))
pub = os.path.join(here, "public")
repo = os.path.dirname(os.path.dirname(here))
args = [a for a in sys.argv[1:] if not a.startswith("--")]
preview = "--preview" in sys.argv
if len(args) != 1: sys.exit(__doc__)
dest = os.path.abspath(args[0])
run = lambda cmd, cwd=repo: subprocess.run(cmd, cwd=cwd, check=True, capture_output=True, text=True).stdout
if not os.path.isdir(os.path.join(dest, ".git")): sys.exit(dest + " is not a git repository")
dirty = bool(run(["git", "status", "--porcelain"]).strip())
if dirty and not preview: sys.exit("Commit or discard the changes in this repository first: the release names the commit it came from.")

build_py = open(os.path.join(repo, "src", "build.py")).read()
version = re.search(r'^VERSION = "([^"]+)"', build_py, re.M).group(1)
tag = re.sub(r"[^a-z0-9]+", "-", version.lower()).strip("-")       # beta 2026-12-12a -> beta-2026-12-12a
# the release's own "What's new" (tools/release/public/whats-new.md): its first line must be this version, so the notes
# are written for each release and never carried over from the last one
wn = open(os.path.join(pub, "whats-new.md")).read().strip().split("\n")
if wn[0].strip() != version: sys.exit("tools/release/public/whats-new.md is for " + wn[0].strip() + ", not " + version + ": write this release's notes there first.")
# only this version's part of the file: each earlier one is on GitHub with its own release
end = next((i for i, l in enumerate(wn[1:], 1) if re.fullmatch(r"beta [0-9-]+[a-z]?", l.strip())), len(wn))
whats_new = [l[2:].strip() for l in wn[1:end] if l.startswith("- ")]
if not whats_new: sys.exit("tools/release/public/whats-new.md has no lines for " + version)
commit = run(["git", "rev-parse", "HEAD"]).strip() + (" (uncommitted changes)" if dirty else "")

# the built site here must be current: the release is made from it
site = os.path.join(repo, "site")
for f in ("stoplight/index.html", "js/data/main-data.js"):
    if not os.path.exists(os.path.join(site, f)): sys.exit("site/" + f + " is missing: run python3 -I src/build.py data/EchoGuide_References.xlsx .")

OUT = [  # tracked files that are not part of the public release (same as the audit release, plus the server side)
    r"(^|/)CLAUDE\.md$", r"^\.claude/", r"^tests/notes_check\.py$",
    r"^README\.md$", r"^\.github/", r"^\.gitignore$", r"^site/",
    r"^src/stats\.html$", r"^netlify/", r"^netlify\.toml$", r"^tools/stats-fn\.test\.mjs$",
    r"^tests/reports/", r"^tests/stoplight/(?!sample-(meas|text)\.txt$)", r"^calc/(structured|stoplight)\.test\.js$",
    r"^tools/reader-compare\.mjs$", r"^tools/make_", r"^tools/reader2/prep-",
    r"^tools/principles/",  # the check of EchoGuide's own principles, with the questions that are still open
    r"^calc/reader4/sources/", r"^tools/reader4/bench", r"^tests/reader-bench/",  # the built-in reader's working notes on its sources, and its scoring sentences
    r"^docs/(?!code-review-2026-12-05\.md$)", r"^tools/release/public/",
]
files = [f for f in run(["git", "ls-files"]).split("\n") if f and not any(re.search(p, f) for p in OUT)]
if dirty:  # a preview also takes new files that are not committed yet
    files += [f for f in run(["git", "ls-files", "--others", "--exclude-standard"]).split("\n") if f and not any(re.search(p, f) for p in OUT)]
# a second lock: private notes and real reports must never leave this repository, whatever OUT says
leak = [f for f in files if re.search(r"(^|/)(CLAUDE|AGENTS)[^/]*\.md$|^\.(?!prettier)|^docs/(changes|history|archive)/|^tests/reports/|^tests/stoplight/(?!sample-)|^tests/notes_check", f)]
if leak: sys.exit("These must not be released; add them to OUT: " + ", ".join(leak))

for name in os.listdir(dest):
    if name == ".git": continue
    p = os.path.join(dest, name)
    shutil.rmtree(p) if os.path.isdir(p) and not os.path.islink(p) else os.remove(p)
for f in files:
    os.makedirs(os.path.dirname(os.path.join(dest, f)) or dest, exist_ok=True)
    shutil.copy2(os.path.join(repo, f), os.path.join(dest, f))

# the names (only) of the website's images, for tests/invariants.test.mjs, which checks every "ASE table" link has a figure
json.dump(sorted(f for f in os.listdir(os.path.join(site, "images")) if re.match(r"^[a-z0-9-]+-\d+\.(png|jpe?g|webp)$", f)),
          open(os.path.join(dest, "tests", "figures.json"), "w"), indent=1)

# ---------- dist/: the download ----------
dist = os.path.join(dest, "dist")
os.makedirs(dist)

# what each reference card names: the topic's guideline, link and the caption of each image (the main page's list)
main_data = open(os.path.join(site, "js", "data", "main-data.js")).read()
topics = json.loads(main_data[main_data.index("{"):main_data.rindex("}") + 1])["topics"]
cards = {"topics": {t["id"]: {"ref": t["ref"], "url": t["url"], "caps": [i["cap"] for i in t["images"]],
                              "credits": [i["credit"] for i in t["images"]]} for t in topics}, "pics": {}}
# the two figures EchoGuide may give out as they are: its own 17-segment drawing and the ESC/EACTS flowchart (CC BY 4.0)
for f in ("lv-regional-wall-segments-1.png", "aortic-stenosis-2.png"):
    cards["pics"][f] = "data:image/png;base64," + base64.b64encode(open(os.path.join(site, "images", f), "rb").read()).decode()
local = {"home": "https://echoguide.ca/", "images": "", "cards": cards}
refcards = open(os.path.join(repo, "src", "refcards.js")).read()  # not loaded by the website, so not in site/js
assert "</script" not in refcards.lower()
first = "\n<script>window.EchoLocal = " + json.dumps(local, ensure_ascii=False) + ";</script>\n<script>\n" + refcards + "\n</script>"
page = standalone.page_of(site, "stoplight/index.html", first,
                          links=(('href="/stoplight/privacy/"', 'href="privacy.html"'), ('href="/stoplight/"', 'href="echo-stoplight.html"'), ('href="/"', 'href="https://echoguide.ca/"')))
assert "../site/images" not in page and "EchoCount = " not in page
open(os.path.join(dist, "echo-stoplight.html"), "w").write(page)

# privacy page of the download: the website's styles and its bookmark section, the rest about the downloaded copy
pv = open(os.path.join(repo, "src", "stoplight-privacy.html")).read()
style = re.search(r"<style>(.*?)</style>", pv, re.S).group(1).replace("__LOOK_CSS__", open(os.path.join(repo, "src", "look.css")).read())
bookmarks = re.search(r"(<h2>What the bookmarks read</h2>.*?</ul>)", pv, re.S).group(1)
tpl = open(os.path.join(pub, "privacy.tpl.html")).read()
open(os.path.join(dist, "privacy.html"), "w").write(tpl.replace("__STYLE__", style.strip()).replace("__BOOKMARKS__", bookmarks).replace("__VERSION__", H.escape(version)))

# terms of use, as text (the same words the page asks the reader to agree to)
terms_js = open(os.path.join(repo, "src", "terms.js")).read()
th = re.search(r"const html = `(.*?)`;", terms_js, re.S).group(1)
th = re.sub(r'<div class="tbtns">.*?</div>', "", th, flags=re.S)
th = re.sub(r"<a [^>]*>Privacy</a>", "(see privacy.html)", th)
th = re.sub(r"<li>", "- ", th)
th = re.sub(r"</(p|li|h2)>", "\n", th)
th = H.unescape(re.sub(r"<[^>]+>", "", th))
terms = "\n".join(l.strip() for l in th.split("\n") if l.strip())
terms = terms.replace("\n- ", "\n\n- ").replace("\nTerms version", "\n\nTerms version")
open(os.path.join(dist, "TERMS.txt"), "w").write("ECHO STOPLIGHT: TERMS OF USE\n\n" + terms + "\n\nThe Apache License 2.0 (LICENSE) also applies: the software is provided \"as is\", without warranty of any kind.\n")

notes = f"""# Echo Stoplight {version}

> Echo Stoplight is a reference calculator and consistency check for health professionals trained in echocardiography. A grade is the published criteria applied to the numbers entered, not a diagnosis. It does not replace clinical judgement; the reporting physician remains responsible for the report. Not reviewed or licensed by Health Canada. Use it with patient reports only as your institution permits, and never enter patient identifiers.

## What's new

{chr(10).join("- " + w for w in whats_new)}

## How to use it

1. Download `echo-stoplight.html` below (or the zip, which adds the privacy policy, terms and checksums).
2. Keep it in one folder, for example Documents\\EchoGuide, and open it in Chrome or Edge. Nothing is installed, and the page cannot send or load anything.
3. Agree to the terms of use, then press Try a sample report, or set up the bookmark and Paste a report.

**Updating:** download the new `echo-stoplight.html` and save it over the old one (same name, same folder): your bookmark keeps working. The zip has no folder inside, so it can be extracted into the same folder, replacing the files.

## Check your download

`SHA256SUMS.txt` below lists the SHA-256 of the zip and of every file in it, including `echo-stoplight.html`.

```
sha256sum -c SHA256SUMS.txt                                        # macOS, Linux
certutil -hashfile echo-stoplight.html SHA256                       # Windows
gh attestation verify echo-stoplight.html -R atulkj/echoguide-stoplight
```

## Known limits

- The ASE figures are not included. Each "ASE table" button opens an EchoGuide reference card: the values the calculator grades with, typed from the published table or flowchart, with a link to the guideline.
- A downloaded copy does not update itself. New versions are published here.

Built from commit `{commit}` of EchoGuide's main repository. Apache License 2.0, provided "as is", without warranty. Credits in NOTICE. Feedback: echoguide.feedback@gmail.com (never send patient information).
"""
open(os.path.join(dist, "CHANGELOG.md"), "w").write(notes)
open(os.path.join(dist, "README.txt"), "w").write(open(os.path.join(pub, "README.txt")).read().replace("__VERSION__", version))
for f in ("LICENSE", "NOTICE"):
    shutil.copy2(os.path.join(pub, f), os.path.join(dist, f))
sums = []
for f in sorted(os.listdir(dist)):
    sums.append(hashlib.sha256(open(os.path.join(dist, f), "rb").read()).hexdigest() + "  " + f)
open(os.path.join(dist, "SHA256SUMS.txt"), "w").write("\n".join(sums) + "\n")

# ---------- the repository's own files ----------
for f in ("README.md", "LICENSE", "NOTICE"):
    shutil.copy2(os.path.join(pub, f), os.path.join(dest, f))
open(os.path.join(dest, "RELEASE_NOTES.md"), "w").write(notes)
open(os.path.join(dest, "VERSION"), "w").write(tag + "\n")
os.makedirs(os.path.join(dest, ".github", "workflows"))
for f in ("release.yml", "checks.yml"):
    shutil.copy2(os.path.join(pub, "workflows", f), os.path.join(dest, ".github", "workflows", f))
open(os.path.join(dest, ".gitignore"), "w").write("node_modules/\n__pycache__/\ntests/generated/\n*.zip\n")

# ---------- tests, run there ----------
t = subprocess.run(["bash", "tools/release/test-release.sh"], cwd=dest, capture_output=True, text=True)
if t.returncode or "RELEASE TESTS PASSED" not in t.stdout: sys.exit("Tests failed in the release:\n" + t.stdout[-3000:] + t.stderr[-2000:])
shutil.rmtree(os.path.join(dest, "tests", "generated"), ignore_errors=True)
for d, dirs, _ in os.walk(dest):
    if "__pycache__" in dirs: shutil.rmtree(os.path.join(d, "__pycache__"))
st = subprocess.run(["node", os.path.join(here, "stoplight-release.test.mjs"), dist], capture_output=True, text=True)
if "Cannot find" in st.stderr and "playwright" in st.stderr: browser = "not run (Playwright is not installed here)"
elif st.returncode: sys.exit("The release page failed its browser test:\n" + st.stdout + st.stderr[-1500:])
else: browser = st.stdout.strip().split("\n")[-1]
size = os.path.getsize(os.path.join(dist, "echo-stoplight.html"))
print(f"{version} ({tag}) from {commit[:7]}: {len(files)} source files, dist/ {len(sums)} files (echo-stoplight.html {size // 1024} KB); release tests passed; browser test: {browser}")
