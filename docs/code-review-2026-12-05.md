# Code review of the audit cleanup (Fable, Dec 5, 2026)

Reviewed: branch `claude/project-thread-dvg3nc` (beta 2026-12-04b, not deployed), everything in the audit scope of
`docs/audit-cleanup-handover.md` section 1, plus the build, headers and the two server functions. The physician
sandbox and the extension were checked only where they touch shared code.

## Verdict

The cleanup is sound and safe to deploy. Nothing was found that changes a grade, a colour or what a visitor sees.
The review found one real bug in the visit counter, one leftover limit from the AI days that could mislabel sentences
in a very long report, a freeze on absurdly large pastes, and a list of small leftovers. The safe ones are fixed on the
branch (section 2). Six things need Atul's decision (section 3).

## 1. What was checked, and how

| Check | Result |
|---|---|
| **Grading code is the live code.** Each grading file as live (`ec63cc2`) was run through the same formatter and compared with the branch. | `classify.js`, `valves.js`, `engine.js`, `summary.js`, `freetext.js`, `matching.js`, `reader2/lexicon.js`, `count.js`, `terms.js`, `ocpop.js`, both tours and both server functions: **identical, zero lines differ.** `reader.js`, `sanitize.js`, `structured.js`: comments only. `corrections.js`, `othercalcs.js`, `reporttext.js`: only the removed AI parts (prompt text, `carry()`, AI reply check). `calc/stoplight.js`: only `impression()` moved to its own file. |
| All tests (`bash tests/run_all.sh`) | Pass. All 1,662 flowchart outcomes match the signed-off snapshot. |
| Browser check: 36 views and flows on desktop, 23 of them again on a phone, against the earlier before/after set | Same page text everywhere (only the version number differs). No console errors, no blocked scripts, no request to any outside host. |
| Security headers | No inline script, no `on…=` attributes, no `javascript:` links in the served pages. Every user-pasted string that reaches the page goes through `esc()` (read by hand: report text, section titles, measurement labels, typed values, quotes). No `eval`, `new Function` or string timers anywhere. |
| What leaves the browser | Only `/api/hit` (the counter: fixed yes/no flags) and, on `/stats/`, `/api/stats`. Nothing from a report. Outside links are the guideline sources only, all `rel="noopener"`. |
| Bookmarks | The one-line bookmarks match a fresh build of their sources. Read by hand: they read only the fields their comments say, and write only to the clipboard. |
| Lint (ESLint recommended rules) | No undefined names. Remaining notes are unused variables (section 4). |
| Stress test: very large or odd pastes into every reader | Normal reports (2–6 KB) read in under 60 ms. See 3.2 for the freeze on huge whitespace runs. |

Correction to the handover: Netlify does not send two Content-Security-Policy headers for a page that matches two
rules. It sends the later, more specific rule's value (confirmed on the live site: `/stoplight/` gets exactly one).
The result is the same (strict policy on `/` and `/stoplight/*`) because the strict rules come after `/*` in
`site/_headers`. The comment in `src/build.py` and the handover now say this, with a one-line check to run after a deploy:
`curl -sI https://echoguide.ca/ | grep -i content-security` should show `script-src 'self'` with no `'unsafe-inline'`.

## 2. Fixed on the branch during the review (no change to grading, colours or layout)

1. **Visit counter bug** (`netlify/functions/hit.mjs`): a referrer host or figure name equal to a word every JavaScript
   object inherits (for example `constructor`) was stored as garbage text instead of a count, because `bump()` used
   `k in obj`. It now counts own keys only. Not exploitable for anything beyond spoiling one day's tally; test added.
2. **Invisible characters in source** (`calc/reporttext.js`, `calc/freetext.js`): zero-width and no-break space
   characters were typed literally inside two regular expressions and one table. Security scanners flag invisible
   characters in code. They are now written as `​` style escapes; behaviour identical.
3. **A stray `</script>`** at the end of `src/main-calc.js` (inside a comment, harmless, left from un-inlining).
4. **Wording on /stoplight/**: the tooltip of "Copy details to send feedback" still said it copies "the proposed
   summary statements". On /stoplight/ it now says "how the text was read and the stoplight" (the physician page
   keeps the old text). This is the one visible change, and only in a hover tip.
5. **Dead code removed**: click handlers for `data-editq`, `data-mt` and `data-ocfull` (nothing creates those any
   more), two references to the removed first-visit tip in the tour, a doubled `if`, a doubled comment, an unused
   variable in `hit.mjs`.
6. **Stale comments** corrected (the removed "Copy for EchoGuide" bookmark, "before anything is sent", "inlined").
7. **Two new checks in `tests/run_all.sh`**: the built `site/` folder equals a fresh build of the sources (Netlify
   serves the committed `site/` as is, so a forgotten rebuild would otherwise serve code that differs from the
   reviewed source), and the two bookmarks equal a fresh build of their sources.

## 3. Needs Atul's decision

**3.1 A leftover limit of 120 readings per report** (`validate()` in `calc/reporttext.js`). It was a guard on AI
replies. With the built-in reader, a report that produces more than 120 readings has the rest silently dropped and
those sentences shown as "not read" although the reader read them. The longest of the 17 test reports produces 31, so
this needs a report about four times longer than any seen. Proposal: remove the limit for the built-in reader. Shared
code, both pages; no effect on any report under 120 readings.

**3.2 Very large pastes can freeze the tab.** Since the AI's 6,000-character limit went, nothing limits the size of a
paste. Several readers slow down sharply on long runs of blank space: 100,000 spaces, tabs or blank lines in a row
freeze the page for 7 to 25+ seconds (reader, export reader, IntelliSpace splitter, identifier check). 20,000 is
fine (under 0.6 s). A normal report cannot do this; a mistaken paste of a whole web page or spreadsheet could. Nothing
is at risk except the visitor's own tab. Proposal: on paste, collapse runs of more than a few hundred blank
characters, and refuse a paste over about 200,000 characters with a plain message.

**3.3 The privacy page does not describe the bookmarks.** It describes the extension in detail, but the bookmarks are
now the main way in and they run inside the hospital's reporting app. Proposal: a short "What the bookmarks read"
section (the same facts as the extension section: which boxes, never the patient header, clipboard only, nothing
sent). Two smaller wording points on the same page: it still mentions the "first-visit tip" (gone since Dec 4), and
it should mention the one cookie the site sets (`eg_terms`, a session cookie holding only the terms version; it
says correctly that the counter uses no cookie). Worth adding one line that a copied report stays on the computer's
clipboard until something else is copied.

**3.4 "Cerebrum" in general wording.** Three lines on /stoplight/ say "Cerebrum isn't changed" / "Update the
measurements in Cerebrum too", also for IntelliSpace users. Proposal: "your reporting app", as other lines already say.

**3.5 Tests and the audit release.** Three test files (`calc/stoplight.test.js`, `calc/structured.test.js`,
`calc/corrections.test.js`) read the real de-identified reports in `tests/reports/` and `tests/stoplight/`, which the
handover keeps out of the release. Without them most of those files' checks (about 785 in all) cannot run there. Choose one: (a) include the
de-identified reports in the private audit repository, (b) leave them out and state in the release notes that those
checks run in the main repository only, or (c) write made-up reports covering the same rules (a few days' work).
Suggest (b) now and (c) over time. Also: some test descriptions still say "goes to the AI"; reword before release.

**3.6 A real test of the bookmarks.** Today the bookmarks are checked by a source comparison and by hand. Because
they run inside the reporting app, an automated browser test against mock Cerebrum and IntelliSpace pages (asserting
exactly what is copied, and that a patient header on the page is never copied) would be the strongest evidence for the
audit. About half a day.

## 4. Suggestions, in order of value (none urgent)

1. **Cache the script files.** `/js/*` has no cache rule, so a browser re-checks all 22 Stoplight scripts on every
   visit. Their addresses already carry a content hash, so `/js/*  Cache-Control: public, max-age=31536000, immutable`
   in `_headers` is safe and makes return visits faster.
2. **One place for "start fresh".** `src/stoplight.js` resets its state in three places (new report, Reset, sample)
   with three slightly different lists; for example Reset leaves the opened folders and a few edit fields that a new
   report clears. No visible bug found, but one `fresh()` function used by all three removes the risk.
3. **Check report no longer waits for anything.** `go()` and `readMeas()` are still written as if waiting for the AI
   (`async`, a "Reading the report…" message that can never be seen). Making them plain functions removes about 15
   lines and a class of timing questions.
4. **Pin the formatter.** `npx prettier` downloads the newest Prettier each time; a new version can reformat files.
   Add `prettier` at a fixed version to `devDependencies`.
5. **Move the stats page's script to a file**, then the whole site can drop `'unsafe-inline'` for scripts (already in
   the handover).
6. **Main page script uses global names** (`open`, `close`, `$`, `esc`, shared with the tour). It works, but `open`
   and `close` replace the browser's own `window.open`/`window.close` on that page. Wrapping `src/main.js` and exposing
   only what the tour and calculator need would be tidier for a reviewer.
7. **Counter endpoint**: `/api/hit` accepts a post from anywhere, so anyone could inflate the counts (never read
   anything). A check that the request comes from the site's own pages (`Sec-Fetch-Site: same-origin`) costs one line.
8. **Unused code left alone on purpose** so the grading files stay identical to live: `p` in `calc/classify.js`,
   `quant()` in `calc/valves.js`, `last` in `calc/freetext.js`. Remove with the next calculator change.
9. Still open from the handover: split `src/stoplight.js` (2,380 lines), move the physician tour steps and CSS out of
   the shared files, extension 1.3/1.4 submission, the tag on GitHub.

## 5. For the local HTML version and the separate repository (handover section 7)

Nothing in the review changes that plan. Two additions: the release script should run the new "site is up to date"
check before copying, and the local build is the natural place to prove "nothing can be sent" with a
`connect-src 'none'` policy, since the counter is already off outside the live hostnames.

## 6. What happened after the review (Dec 5, 2026)

Atul said "deploy all everywhere". Deployed the same day as **beta 2026-12-05a** to the main page, /stoplight/ and /stoplight/physician/ (commit `1295ecb`), with the audit cleanup and the merged extension 1.4.0 files.

- 3.1 The 120-statement limit in `validate()` is removed.
- 3.2 Paste size limit: a paste or a box over 60,000 characters is not brought in ("That is too long for Echo Stoplight…"), and runs of 200 or more spaces or 20 or more blank lines are collapsed first (`MAXC`, `tidy()`, `fits()` in `src/stoplight.js`). A 5 MB paste is refused in about a quarter of a second; a report just under the limit checks in about a second.
- 3.3 The privacy page has a section "What the bookmarks read", names the `eg_terms` cookie and no longer mentions the first-visit tip.
- 3.4 Three user-facing lines say "your reporting app" instead of "Cerebrum".
- 3.5 Tests in the audit release: planned as option (b), leave the real reports out and say so. To be done by the release script (handover section 7c).
- 3.6 Browser test of the bookmarks: `tools/bookmarklet/browser.test.mjs` (15 checks on made-up mock pages; needs Playwright, so it is not in `tests/run_all.sh`).

Checked after the deploy: all three pages show beta 2026-12-05a; `/` and `/stoplight/*` send one Content-Security-Policy with `script-src 'self'` and no `'unsafe-inline'`; the pages load with no console errors and no request to another host; the sample report checks on both Stoplight pages.

On the branch, not yet live: the privacy page's IntelliSpace line names the six side-panel boxes (wording only). Goes with the next deploy.

Found while testing: `EchoTerms` loops forever after "I agree" when the cookie can't be stored (a page opened from file://). The site and the extension are not affected; fix it for the local HTML version.
