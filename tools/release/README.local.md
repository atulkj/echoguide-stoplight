# EchoGuide: audit release

This repository holds the code that runs for a visitor to **echoguide.ca** (ASE reference images and the echo
calculator) and **echoguide.ca/stoplight/** (Echo Stoplight, which checks an echo report's text against its
measurements). It is made for code review. EchoGuide is made by Dr. Atul Jaidka.

It is **generated**, not edited: a script in the main EchoGuide repository copies the files here, builds the pages,
runs the tests and writes the checksums. `RELEASE.md` says which version this is and which commit it came from.
A fix is made in the main repository and the release is made again.

Echo Stoplight is a reference calculator and consistency check for health professionals trained in echocardiography.
It works only on the measurements and report text entered. It grades the measurements against published reference
tables and flowcharts, mainly those of the American Society of Echocardiography, and a small number of EchoGuide's
own conventions, each labelled where it is used. It then flags where the report text differs from those grades. Each
result shows the measurements used, what was left out or could not be graded, and a link to the table or flowchart
applied, so the reader can review the basis and rely on their own judgement. It does not acquire or analyze images
or signals, and does not recommend tests or treatment. A grade is the published criteria applied to the numbers
entered, not a diagnosis. It supports the reader's review and does not replace clinical judgement. The reporting
physician remains responsible for the report and for all clinical decisions. EchoGuide is in beta testing, has not
been reviewed or licensed by Health Canada or any other regulator, and can make mistakes. Use it with patient
reports only as your institution permits, and never enter patient identifiers.

## What to know first

- **Everything runs in the visitor's browser.** The report text and measurements are read, graded and compared by the
  scripts in `site/js/`. Nothing from a report is sent to a server or stored.
- **No AI.** The report text is read by a fixed, rule-based reader (`calc/reader4/`); grading is fixed code applying
  the ASE tables and flowcharts (`calc/`).
- **No outside code.** The pages load only their own files. The Content-Security-Policy in `site/_headers` allows
  scripts and connections from the site itself only (`script-src 'self'`, `connect-src 'self'`), and the pages have
  no inline script.
- **The only request the pages make** besides loading their own files is the usage counter (`src/count.js` to
  `netlify/functions/hit.mjs`): the page name, an event name (for example "check") and a few yes/no flags. No report
  content, no IP address, no cookie, no visitor ID.
- **One cookie**: `eg_terms`, the version of the terms of use the visitor agreed to; removed when the browser closes.

## Layout

| Folder | What it is |
|---|---|
| `site/` | The built website, exactly as served: the pages, `site/js/` (every script, copied unchanged from its source file, so `site/js/calc/engine.js` is `calc/engine.js`), `site/js/data/` (the pages' data), the images, `_headers` |
| `src/` | The pages' templates and scripts: main page (`index.tpl.html`, `main.js`, `main-calc.js`), Echo Stoplight (`stoplight.tpl.html`, `stoplight.js`, `stoplight-physician.js` for Approve and the summary statements, `stoplight-workspace.js` and `.css` for the Findings layout and review bar), terms, tours, the calculator pop-up, the usage counter, and `build.py`, which writes `site/` |
| `calc/` | The calculator: grading (`classify.js`, `engine.js`, `valves.js`, `summary.js`, `othercalcs.js`), reading measurements (`structured.js`, `freetext.js`, `sanitize.js`), reading and comparing report text (`reader4/`, `reporttext.js`, `stoplight.js`, `corrections.js`, `matching.js`), and the reference data (`refdata.py`, `valvedata.py`, `inputs.py`, which write `reference.json` and `inputs.json`) |
| `calc/reader4/` | The built-in reader. `PROVENANCE.md` lists the word sources and their licences; `DEVLOG.md` is its dated record |
| `calc/reader2/` | The reader before it: its list of doubtful words and of measurement names, still used, with the sources and record that apply to both |
| `tools/bookmarklet/` | The two bookmarks a user clicks on their own echo report to copy it (source, built one-line form, and a browser test) |
| `netlify/functions/` | The only server code: the usage counter (`hit.mjs`) and its key-protected totals (`stats.mjs`) |
| `standalone/` | The two pages as single files that open without a web server (see below) |
| `tools/release/` | The script that made this release and the standalone pages |
| `tests/`, `calc/*.test.js`, `tools/` | The tests |
| `docs/` | The code review of December 5, 2026 |

## Standalone pages (no web server)

`standalone/` holds the two pages as single files that open straight from a folder: `echoguide-<version>.html` and
`echo-stoplight-<version>.html` (plus `privacy.html`). To use them, download this repository (Code, Download ZIP),
unzip it and open the file in Chrome or Edge. Each file is the built page with every script placed inside it,
unchanged. The differences from the website:

- The ASE pictures are read from `site/images/` in the same download. Echo Stoplight also works as one file on its
  own; only its "ASE table" pictures need the folder.
- The page carries its own Content-Security-Policy with `connect-src 'none'`: it cannot send anything to, or load
  anything from, any address, and it runs only the scripts inside the file (`script-src` lists each one's SHA-256).
- The usage counter (`src/count.js`) is left out of the standalone pages.
- Built with `ECHOGUIDE_CONTACT` set, the feedback address shown is that internal contact.
- A local file keeps no cookie, so agreeing to the terms of use is remembered for the browser tab only.
- A standalone file does not update itself: its name and footer carry the version.

They are written by `tools/release/standalone.py` and checked by `tools/release/standalone.test.mjs`.

## Run it

- **The site**: `python3 -m http.server 8000 --directory site`, then open http://localhost:8000/ and
  http://localhost:8000/stoplight/ (press "Try a sample report").
- **Build**: `python3 -I src/build.py data/EchoGuide_References.xlsx .` rewrites `site/` from the sources (needs
  Python 3 with `openpyxl`). The result is identical to the `site/` here.
- **Tests**: `npm ci` once (it installs the usage counter's one dependency, `@netlify/blobs`), then
  `bash tests/run_all.sh` (Node 22 and Python 3; about a minute). It also checks that `site/` and the
  bookmarks match their sources.
- **Checksums**: `sha256sum -c MANIFEST.sha256`.

## What is not here, and why

- **Real echo reports.** The main repository tests the readers against real, de-identified reports. They are not
  shared, so they and the two test files that need them (`calc/structured.test.js`, `calc/stoplight.test.js`) are
  left out. Those tests passed in the main repository on the commit this release came from. All test data here is
  made up.
- **Two unlisted test pages and a private statistics page.** They are separate from what a visitor to the two pages
  above runs. Every file here is copied unchanged from the main repository.
- **History.** Each release is one commit.

The ASE figures in `site/images/` belong to their publishers; they are here only so the site runs as it does live.
