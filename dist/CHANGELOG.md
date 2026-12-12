# Echo Stoplight beta 2026-12-12c

> Echo Stoplight is a reference calculator and consistency check for health professionals trained in echocardiography. A grade is the published criteria applied to the numbers entered, not a diagnosis. It does not replace clinical judgement; the reporting physician remains responsible for the report. Not reviewed or licensed by Health Canada. Use it with patient reports only as your institution permits, and never enter patient identifiers.

## What's new

- Add statement (a finding the report doesn't mention) has the Change grade list too: pick a grade and Use this adds the standard sentence for it. The aorta's list includes Borderline dilated.
- Use this and Use my wording close the finding's row. Use my wording also marks the finding as reviewed: your sentence stands even when it differs from the measurements or the built-in reader can't read it.
- The Paste button turns green with "✓ Received" for a moment once a report is pasted.
- Borderline (EchoGuide's own convention; ASE prints no borderline grade): "borderline dilated" LV, RV, LA, RA, aortic root or ascending aorta agrees when the measurement is above the upper limit of normal by no more than 5%; normal or more than 5% above is unclear (yellow), moderate or severe is different (red). "Borderline" before any other graded finding is read as mild.
- The built-in reader reads "mild-moderate" and "moderate-severe" written with a hyphen, and passes over "multiple jets".
- Read in part: a sentence with a few unknown words is read for the finding it states (structure and grade), with a dotted outline and "Read in part" naming the words passed over. Negation, hedge and history words still stop it.

## How to use it

1. Download `EchoGuide-Stoplight-beta-2026-12-12c.zip` below and unzip it.
2. Open `echo-stoplight.html` in Chrome or Edge. Nothing is installed, and the page cannot send or load anything.
3. Agree to the terms of use, then press Try a sample report, or set up the bookmark and Paste a report.

## Check your download

`SHA256SUMS.txt` below lists the SHA-256 of the zip and of every file in it.

```
sha256sum -c SHA256SUMS.txt                                        # macOS, Linux
certutil -hashfile EchoGuide-Stoplight-beta-2026-12-12c.zip SHA256            # Windows
gh attestation verify EchoGuide-Stoplight-beta-2026-12-12c.zip -R atulkj/echoguide-stoplight
```

## Known limits

- The ASE figures are not included. Each "ASE table" button opens an EchoGuide reference card: the values the calculator grades with, typed from the published table or flowchart, with a link to the guideline.
- A downloaded copy does not update itself. New versions are published here.

Built from commit `84506b8d71f02280469a846745b4164162b22f99` of EchoGuide's main repository. Apache License 2.0, provided "as is", without warranty. Credits in NOTICE. Feedback: echoguide.feedback@gmail.com (never send patient information).
