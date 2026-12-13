# Echo Stoplight beta 2026-12-13c

> Echo Stoplight is a reference calculator and consistency check for health professionals trained in echocardiography. A grade is the published criteria applied to the numbers entered, not a diagnosis. It does not replace clinical judgement; the reporting physician remains responsible for the report. Not reviewed or licensed by Health Canada. Use it with patient reports only as your institution permits, and never enter patient identifiers.

## What's new

- Regurgitation is described, never graded (EchoGuide's own rule). The flowcharts start with criteria seen on the images, so the result says how many findings fall in the mild, moderate or severe range and lists them, with no overall grade. In Echo Stoplight a regurgitation grade in the text that differs from that range is yellow, never red.
- LV size: LVEDV/BSA and the LV diastolic diameter must give the same grade when both are measured. The diameter is compared as its BSA index (LVIDd/BSA) when BSA is known, the same as the RV basal diameter; the plain LVIDd is shown beside it and decides only without a BSA. Both dilated with different grades reads "Dilated LV – not graded"; one normal and one dilated reads "Not graded – measurements disagree". Detailed analysis explains it. An LVEDV that is not indexed decides only when neither of the others is available. EchoGuide's own rules, labelled in the result.
- RV size: the same rule for the 3D RV volume index and the basal diameter. RA size: the RA volume index decides; other RA measurements are shown beside it.
- Valve flowchart criteria about chamber size ("Normal LV size", "Dilated RV with preserved function"…) use the same result as the Simplified analysis; when it is not graded the criterion is not usable.
- Diastolic chart: PASP is rounded to a whole number like the RV table (34.6 mmHg counts as 35); a LAVI below 10 mL/m² is left out.
- Other red flags: a typed RA pressure of 15 mmHg or more is listed; an abnormal TR velocity is listed whenever no RVSP is graded.
- Updating keeps your bookmark: each release now also has `echo-stoplight.html` on its own, always under that name. Keep it in one folder (for example Documents\EchoGuide) and save each new one over it. https://echoguide.ca/stoplight/ always downloads the latest.
- The zip has no folder inside, so it can be extracted into the same folder, replacing the files.
- No changes to grading or the built-in reader since beta 2026-12-12c (the same as echoguide.ca beta 2026-12-12d).

## How to use it

1. Download `echo-stoplight.html` below (or the zip, which adds the privacy policy, terms and checksums).
2. Keep it in one folder, for example Documents\EchoGuide, and open it in Chrome or Edge. Nothing is installed, and the page cannot send or load anything.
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

Built from commit `acd37bf593284c8b04f774dad6c4a768d8656335` of EchoGuide's main repository. Apache License 2.0, provided "as is", without warranty. Credits in NOTICE. Feedback: echoguide.feedback@gmail.com (never send patient information).
