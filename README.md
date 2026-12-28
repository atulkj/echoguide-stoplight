# Echo Stoplight

**Echo Stoplight checks an echo report against its own measurements, on your own computer.** Download it, open the
HTML file in Chrome or Edge, and paste a report in: it grades the measurements against published reference tables
and flowcharts and flags where the report's text says something different. Nothing is installed and nothing is sent
anywhere. It is made by Dr. Atul Jaidka, a cardiologist.

> **Intended use.** Echo Stoplight is a reference calculator and consistency check for health professionals trained
> in echocardiography. It works only on the measurements and report text you enter. It grades the measurements
> against published reference tables and flowcharts, mainly those of the American Society of Echocardiography, and a
> small number of EchoGuide's own conventions, each labelled where it is used. Each result shows the measurements
> used, what was left out or could not be graded, and the table or flowchart applied, so you can review the basis
> yourself. It does not acquire or analyze images or signals, and does not recommend tests or treatment. A grade is
> the published criteria applied to the numbers entered, not a diagnosis. It does not replace clinical judgement; the
> reporting physician remains responsible for the report. It is in beta, has not been reviewed or licensed by Health
> Canada or any other regulator, and can make mistakes. Use it with patient reports only as your institution
> permits, and never enter patient identifiers.

## Download and open

1. Download [`echo-stoplight.html`](../../releases/latest/download/echo-stoplight.html) from the latest release (the
   release also has a zip with the privacy policy, terms and checksums).
2. Keep it in one folder, for example `Documents\EchoGuide`, and open it in Chrome or Edge.
3. Agree to the terms of use, then press **Try a sample report**, or bring in your own report with the bookmark
   and **Paste** (the page walks you through setting up the bookmark).

**Updating:** download the new `echo-stoplight.html` and save it over the old one, same name and same folder, so
your bookmark keeps working. The zip has no folder inside: extract it into the same folder and replace the files.
A downloaded copy does not update itself. Its version is in its footer; new versions are published on the
[Releases](../../releases) page, each with notes on what changed. The ASE reference tables and flowcharts on
[echoguide.ca](https://echoguide.ca/) stay online.

## Check your download

Each release lists the SHA-256 of the zip and of every file in it (`SHA256SUMS.txt`), and carries a GitHub build
attestation that ties the zip and `echo-stoplight.html` to the commit and the workflow run that built them.

```
sha256sum -c SHA256SUMS.txt                                  # macOS and Linux
certutil -hashfile echo-stoplight.html SHA256                  # Windows
gh attestation verify echo-stoplight.html -R atulkj/echoguide-stoplight
```

## What it sends

Nothing. The page carries its own Content-Security-Policy with `connect-src 'none'`: it cannot send anything to, or
load anything from, any address, and only the scripts inside the file can run. There is no usage counter, account,
cookie or update check. The reader and the grading are fixed, rule-based code in the file: no AI. See `privacy.html`
in the download.

## Reference cards instead of the ASE figures

The website shows the original ASE figures, which EchoGuide does not have permission to give out. In the download,
each "ASE table" button opens an **EchoGuide reference card** instead: the values the calculator grades with, typed
from the published table or flowchart, with a link to the guideline. A card is a typed copy, not the published
figure, which may hold more rows and footnotes.

## For IT and privacy officers

| Question | Answer |
| --- | --- |
| What is it? | One HTML file (`echo-stoplight.html`, about 1.6 MB) with every script inside it, plus a privacy page and text files |
| Install | None. No admin rights, no services, no executable |
| Network | None: `connect-src 'none'` and `default-src 'none'` in the page's own policy |
| Data kept | A few settings in the browser's local storage (which reading software, the look, setup seen). The terms agreement is kept for the browser tab. Report text is never stored |
| Clipboard | The Paste button reads the clipboard once and then empties it |
| Verification | `SHA256SUMS.txt`, the build attestation, and this repository's source |

## Source

This repository is generated from EchoGuide's main repository by its release script; changes are made there and
published here with each release. `src/` and `calc/` hold the page and the calculator (`PROVENANCE.md` in
`calc/reader4/` and `calc/reader2/` list every word source of the built-in reader), `src/refcards.js` draws the reference cards, `dist/` holds the files
of the current release, and `.github/workflows/` builds and checks each release. Tests: `bash tools/release/test-release.sh`.

## Feedback and licence

Feedback: echoguide.feedback@gmail.com. Please never send patient information.

Licensed under the [Apache License 2.0](LICENSE), provided "as is", without warranty of any kind. The licence gives
no right to the names EchoGuide or Echo Stoplight for a changed copy. Credits and sources: [NOTICE](NOTICE).
