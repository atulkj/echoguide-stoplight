# Echo Stoplight beta 2026-12-28a

> Echo Stoplight is a reference calculator and consistency check for health professionals trained in echocardiography. A grade is the published criteria applied to the numbers entered, not a diagnosis. It does not replace clinical judgement; the reporting physician remains responsible for the report. Not reviewed or licensed by Health Canada. Use it with patient reports only as your institution permits, and never enter patient identifiers.

## What's new

- This version holds two changes: new grading rules, and a new built-in reader for the report text. Both can change what the same report shows. The grading changes come first below, then the reader.
- Grading: the same measurements can grade differently than before, and the colours follow. The next lines list each change. These rules are EchoGuide's own and are labelled where they are used.
- Valves: one value in the severe range now reads "Consider severe …" also when nothing else was measured. An aortic valve area of 0.8 cm² alone reads "Consider severe AS"; before, it was not enough information to grade. One tricuspid finding alone, such as a mean gradient of 6 mmHg, reads "Consider significant tricuspid stenosis". With a normal value beside it there is no result, and both are named.
- Mitral stenosis is flagged and no longer graded. A valve area of 1.5 cm² or less, or a pressure half-time of 150 ms or more, reads "Consider severe mitral stenosis". Otherwise a mean gradient of 5 mmHg or more reads "Consider mitral stenosis". The columns of the 2009 table are on the reference card but no longer used, and the pulmonary artery pressure no longer counts.
- A replaced or repaired valve is not graded for now, neither as a native valve nor as a prosthetic one. This covers TAVR, valve replacement, valve repair, rings and clips when the report text says so, and values entered as prosthetic. The values are only listed, and a high value gives no warning: read them yourself. A line above the results says which valve was set aside, with "Not the case" to undo it. "Aortic valve surgery", Ross and Bentall are not recognised: that valve is still graded as a native one. A mitral valve that was replaced, repaired or clipped also switches the diastolic grade off.
- Right atrium size: the volume index, the area and the dimensions must give the same grade. When they differ, the size is not graded and each value is named. Before, the volume index decided alone.
- RV systolic function: a 3D RVEF or free-wall strain that is worse than the grade is named in a yellow note. TAPSE, S′ and FAC still decide the grade.
- Values that cannot be right: each measurement that decides a result has a lowest and a highest believable value, far outside what is seen in patients. A value outside them (a peak velocity of 42 m/s, an LVEF of 0.55%) reads "Not graded: check the measurement" and is not used. A minus sign on a velocity is ignored: -4.2 m/s reads severe, where it had read as no stenosis. A small left ventricle or left atrium is graded normal down to its lowest believable value.
- An abnormal result without a grade is pointed out, when the report leaves it out and beside "Normal echocardiogram". It is red when it is abnormal either way (LAVI 41.6, between mild and moderate) and yellow when it may be normal (measurements that disagree, low-gradient aortic stenosis, regurgitation findings in different ranges). Before, many of these had no row, or a grey one.
- Green only for a grade that a measurement supports. When the measurements give no single grade, a grade in the text is green only if one of them gives it, and otherwise yellow or red. Expect more yellow rows than before.
- A range in the report text agrees with both of its ends. "Moderate to severe AS" is green beside a moderate and beside a severe velocity; it had been red beside both.
- Aortic stenosis: a peak velocity that falls between two printed columns (2.51 to 2.59 or 2.91 to 2.99 m/s) is no longer left out of the grade. It is on the boundary of both columns (EchoGuide's own rule, as for chamber sizes): 2.95 m/s reads "Mild to moderate AS (on the boundary)" unless the mean gradient decides, and either grade in the report text agrees. Before, 2.95 m/s with a gradient of 18 mmHg read as no significant stenosis.
- A wall between two printed ranges agrees with either grade in the report. When it is between normal and mild (a 10.5 mm septum in a man), it is no longer red when the report leaves it out.
- Check again keeps your measurement edits on the same report when the measurements box has not changed. When another report is typed or pasted over it, the edits are not carried over, and a line says so. Undo brings back every printed value that EchoGuide's value had replaced.
- Summary statements: a critical aortic or mitral stenosis is no longer followed by "No significant valve disease detected."
- Summary statements: changing a measurement, Male or Female, or Contrast after you approve the text now clears the approval, as changing the text already did, and says so. Approve again and the statements are rebuilt with the new numbers. Before, they could keep an old number.
- Typed measurements with certain words that change the meaning ("Prior LVEF 40%", "RV EDV 3D 140") are listed under Match to… instead of being read as the closest name.
- Built-in reader: it is new (version 4.1). It reads many more ways of wording a report, from different countries and reporting styles: "Mod MR", "Diffuse hypokinesia", "RVSP is raised", "No PAH", "Mild pericardial effusion", "Severe AS, peak velocity 4.5 m/s". In a test of 320 made-up sentences it reads 268 rightly and 1 wrongly; the version before read 209 rightly and 2 wrongly.
- The colour of a row can change, because more of the report text is read and compared. Expect fewer grey and "Not mentioned" rows. Where the reader now also takes the number written in the sentence, a small difference from the measured value makes the row red: "LVEF normal at 60%" beside a measured 61%.
- "LV function not significantly impaired" had been read in part as impaired, and "not clearly severe AS" as severe. Both are now left unread.
- "RVSP 45 mmHg + RAP" is no longer read as an RVSP of 45, because the right atrial pressure is still to be added. The sentence is listed as unread.
- Still left unread for you: "Good LV function", "AF" as a short form ("Rhythm: AF"), a normal IVC size alone, a finding that names no valve ("Mild regurgitation" after "Mitral valve: thickened leaflets."), and a finding written in one sentence with a replaced or repaired valve.
- Some findings in the text also stop the diastolic grade, for example atrial fibrillation or mitral stenosis. When such a finding stands only in an unread sentence, the grade is still given: tick the condition yourself in Detailed analysis.
- The new reader changes no grading rule, cut-off or flowchart. It changes which sentences of the report text are read and compared.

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

Built from commit `4d69741e49199a7b107db3f257ae3c2f52721b1a` of EchoGuide's main repository. Apache License 2.0, provided "as is", without warranty. Credits in NOTICE. Feedback: echoguide.feedback@gmail.com (never send patient information).
