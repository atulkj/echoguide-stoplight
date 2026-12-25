# Echo Stoplight beta 2026-12-25a

> Echo Stoplight is a reference calculator and consistency check for health professionals trained in echocardiography. A grade is the published criteria applied to the numbers entered, not a diagnosis. It does not replace clinical judgement; the reporting physician remains responsible for the report. Not reviewed or licensed by Health Canada. Use it with patient reports only as your institution permits, and never enter patient identifiers.

## What's new

- The built-in reader is corrected (version 2.1). It no longer gives a finding the grade, the "no" or the number of the finding beside it. "Global hypokinesis, AR none" had been read as normal LV systolic function, "LVEF 35% (normal 52-72%)" as a normal LVEF, and "Mildly dilated LA and RA, normal LV size" as a normal RA. Such a reading could turn a row green that should not be.
- When a sentence can be read two ways, the reader now leaves it unread, underlines it in the report text and counts it there ("3 unread sentences"). Read those yourself. Expect more of them than before in some reports.
- A reason for the study written on one line ("Reason for study: Severe AS"), a finding from an earlier study ("Severe AS (2021)") and another test's finding ("LVH on ECG") are no longer read as findings of this study. A finding is no longer lost when the same words stand earlier in the report, for example in the indication.
- Some findings in the text also stop the diastolic grade, for example atrial fibrillation or mitral stenosis. A wrong one no longer does: "Mild LVH, QRS 150 ms" had been read as mitral stenosis. "Paroxysmal atrial fibrillation" is not taken as the rhythm of this study. When such a finding stands only in an unread sentence, the grade is still given: tick the condition yourself in Detailed analysis, under "The ASE 2025 diastolic algorithm (Figure 3) is not applied in".
- No grading rule, cut-off or flowchart changed. The colour of a row can change, because the finding read from the text does.
- Aortic stenosis, ESC/EACTS 2025 flowchart: when the low-flow, low-gradient side stops because the report has no LVEF, Detailed analysis now asks the step's own question, "is the LVEF 50% or more?". Use the report text (offered when it says normal or hyperdynamic, moderately or severely reduced, or gives an LVEF on one side of 50%), choose ≥50% or <50%, or type an LVEF. The result then reads "Consider paradoxical…" or "Consider classical…", marked "Supplied by you", with Undo.
- The answer is used for that step only and is not a measurement: LV systolic function, the Simplified analysis, the colours and the summary statements don't use it. A measured LVEF always comes first. Taking the text's "normal" as 50% or more is EchoGuide's own convention.
- IntelliSpace bookmark, for copies that came in cut off: the bookmark reads only the report showing on screen. A report viewer kept off screen could be read before it, and its copy carried the page's style lines ("margin-bottom: 0.9em;") and no measurements. Its note now says how many measurement lines it copied, and says when the report is not showing on screen. Drag the IntelliSpace bookmark in again once to get it (Set up).
- What the bookmark reads is unchanged: the report text from the interpretation summary down to the signature, and the side-panel values. Measurement tables printed above the summary are still not copied: for such a report, select it yourself from the first measurement table to the end of the text, copy it and press Paste.
- Echo Stoplight says when a copy looks incomplete or came in with few measurements, and what to do.
- Simplified analysis, LV size: a measurement set aside as "check the measurement" (an LVIDd/BSA below 15 mm/m², an LVEDV/BSA below 20 mL/m²) is no longer what the row rests on: the next LV size measurement decides, so LVIDd still grades the row. The set-aside value is shown beside it with "not used". A value below the ASE normal range that EchoGuide calls normal says so in the row (EchoGuide's own rule).
- The built-in reader reads "<50%" and ">50%" written beside an IVC collapse, and passes over a cut-off in brackets such as "(<2.1 cm)". "Normal IVC size (<2.1 cm) and <50% collapse (RAP 8 mmHg)" had been read in part as a normal RA pressure; it is now read whole as intermediate, 8 mmHg. Nothing is graded differently.
- Bring in report: after a paste, the Paste button stays green with "Received" until you press Check report, so you can see the report is in while you choose Male or Female and confirm it. It went back after a moment before. Reset, or emptying both boxes, also puts it back.
- Detailed analysis lays the diastolic chart out step by step in one block: Step 1 (is e′ reduced?), Step 2 (are other markers abnormal?), Steps 1–2 (diastolic dysfunction present?), the grading chart's three variables, and the result. Each measurement shows its value, the chart's cut-off and what it counted as.
- It replaces the one-line Step 1–2 explanation and the separate rows for LA pressure and the three variables. With a diastolic exclusion ticked, the rows show as before.
- No grade, rule or result changed: the block only shows what the calculator already worked out.
- Findings: the RV systolic function row now shows every measurement it rests on, TAPSE, RV S′ and FAC as measured, instead of only the first one. Grading and results are unchanged.
- Bringing in the report is now its own first step, and it fills the page. A row of four steps runs across the top: Bring in report, Measurements, Findings, Summary statements. It replaces the three tabs and the side panel that folded away.
- On step 1, Paste, Male or Female, Contrast, "Confirmed de-identified data" and Check report sit in one row, and the measurements and the report text are in two large boxes side by side, so you can see what was pasted before you confirm it.
- The Measurements box shows what was read as a list: each label, value and unit as written in your reporting app, in the order pasted, with a line that is not used or not recognised tagged. "Edit as text" shows the pasted lines themselves. Nothing is graded on this step.
- After a check the page moves on to Measurements. Step 1 takes you back to the two boxes at any time; change a box and press "Check again" to update the results.
- The tour follows the new steps. Grading, the built-in reader and the results are unchanged.
- A reference card opened from Detailed analysis now shows this study on it. Each measured value sits beside its row in a "This study" column, with the printed range it is in marked in blue; a value between two printed ranges is marked across both. For a sex-specific row the other sex's ranges are greyed.
- Flowchart cards show the study too: each regurgitation criterion is marked met, not met or not available; the diastolic chart shows the steps the study went through; LV geometry marks the quadrant; the IVC table marks the row. The calculator's result is printed under the table.
- The card marks only what the calculator found, the same result as in Detailed analysis. Nothing is graded on the card. Where EchoGuide reads a value in its own way (a small LV, a hyperdynamic LVEF, RA pressure, the aorta's bands), the card says so in the calculator's words instead of marking a range the number is not in.
- A calculated value on the boundary of two ranges is no longer written out with all its decimals ("On the boundary: 30.3 mm/m²", not 30.303030303030305).
- Cerebrum's new mitral regurgitation fields are read: EROA (PISA), MR peak velocity and MR VTI. When no regurgitant volume is printed, EchoGuide calculates it as EROA × MR VTI and labels it. As for every regurgitation, the values are listed by their printed range and no overall grade is given.
- A chamber measurement between two printed ranges is no longer rounded into a grade (EchoGuide's own rule, labelled). On the LV and LA tables it reads "On the boundary" with both grades named: LAVI 41.6 mL/m² is on the boundary of mild and moderate. The Simplified row reads "On the boundary – not graded" unless a second measurement of the chamber gives one of the two grades. In Echo Stoplight either grade in the text agrees. Rows printed with ≤ or ≥ signs (TR velocity, RVSP) are unchanged.
- Aortic stenosis: the higher column of peak velocity and mean gradient decides, and one of them is enough (a peak velocity of 4.0 m/s or more, or a mean gradient of 40 mmHg or more, reads severe). A valve area or velocity ratio in a higher column is named in a note. When velocity and gradient are not severe and the AVA is 1 cm² or less, or the indexed AVA 0.6 cm²/m² or less, the result follows the ESC/EACTS 2025 flowchart's low-gradient side: stroke volume index 35 mL/m², then LVEF 50%. EchoGuide's own rules, labelled in the result.
- When the report text states an aortic or mitral prosthesis, or a prosthetic valve measurement is entered, the native-valve stenosis table is not applied to that valve. Echo Stoplight says so under the vitals row, with "Not the case" to undo it.
- "Normal echocardiogram" and "No significant valve disease" are never green: measurements alone cannot confirm them. They are grey (no measurement to compare) unless a measurement entered contradicts them.
- The "Mark as reviewed" button now reads "Accept as written". It works the same: the item turns green and Undo puts it back.
- When the measurements box changes after a check, the results say they are out of date until Check report is pressed again. Pasting a whole new report over the old one clears the last results and the Male/Female and de-identified choices.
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

Built from commit `b55d0e4b93623d43e5709462e77757232e51d09b` of EchoGuide's main repository. Apache License 2.0, provided "as is", without warranty. Credits in NOTICE. Feedback: echoguide.feedback@gmail.com (never send patient information).
