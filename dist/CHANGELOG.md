# Echo Stoplight beta 2026-12-12a

> Echo Stoplight is a reference calculator and consistency check for health professionals trained in echocardiography. A grade is the published criteria applied to the numbers entered, not a diagnosis. It does not replace clinical judgement; the reporting physician remains responsible for the report. Not reviewed or licensed by Health Canada. Use it with patient reports only as your institution permits, and never enter patient identifiers.

## What's new

- First release of Echo Stoplight as a download: one file you open in Chrome or Edge on your own computer. Nothing is installed, and the page cannot send or load anything.
- Each "ASE table" button opens an EchoGuide reference card: the values the calculator grades with, typed from the published table or flowchart, with a link to the guideline. The original ASE figures stay on echoguide.ca.
- Grading and the built-in reader are the same as on echoguide.ca (beta 2026-12-11a): no grading changes.

## How to use it

1. Download `EchoGuide-Stoplight-beta-2026-12-12a.zip` below and unzip it.
2. Open `echo-stoplight.html` in Chrome or Edge. Nothing is installed, and the page cannot send or load anything.
3. Agree to the terms of use, then press Try a sample report, or set up the bookmark and Paste a report.

## Check your download

`SHA256SUMS.txt` below lists the SHA-256 of the zip and of every file in it.

```
sha256sum -c SHA256SUMS.txt                                        # macOS, Linux
certutil -hashfile EchoGuide-Stoplight-beta-2026-12-12a.zip SHA256            # Windows
gh attestation verify EchoGuide-Stoplight-beta-2026-12-12a.zip -R atulkj/echoguide-stoplight
```

## Known limits

- The ASE figures are not included. Each "ASE table" button opens an EchoGuide reference card: the values the calculator grades with, typed from the published table or flowchart, with a link to the guideline.
- A downloaded copy does not update itself. New versions are published here.

Built from commit `c32ce91a9976d90ea946510860572e8da90f3e49` of EchoGuide's main repository. Apache License 2.0, provided "as is", without warranty. Credits in NOTICE. Feedback: echoguide.feedback@gmail.com (never send patient information).
