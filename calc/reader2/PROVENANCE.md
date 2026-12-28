# Reader V2: provenance log

V2 is archived. Its word list went into V4 (`calc/reader4/`), and everything below still applies there; `guard.js` and `measures.js` here are still used.

Every word taken from V2 names one of the sources below (the `src` field of each entry in `calc/reader4/lexicon.js`; the generated lists name theirs in their headers). `tools/reader4/reader4.test.mjs` fails if an entry has no source, names one not listed here, or carries a convention not listed here.

**Rule (Atul, Dec 1, 2026):** no V2 word or frame comes from Atul's uploaded reports or from the V1 patterns (`calc/phrases.js`). His reports are a sealed scoring set: counts only; a sentence is opened only where two readers both read it and disagree.

## Sources in use

| Id | Source | What was taken | Licence | How it was read | Date |
| --- | --- | --- | --- | --- | --- |
| `ASE2002` | Gardin et al., Recommendations for a Standardized Report for Adult Transthoracic Echocardiography, JASE 2002. https://www.asecho.org/wp-content/uploads/2025/04/Standardized_Echo_Report_Rev1.pdf | Appendix term tree, sections I to XII: structure names, attributes, value words | Copyright ASE. No open licence. Vocabulary only; no sentence is copied. For Atul's legal review | Through a text conversion of the PDF, not the PDF itself: spellings to be spot-checked against the PDF | Dec 1, 2026 |
| `ASE2025` | Taub et al., Guidelines for the Standardization of Adult Echocardiography Reporting, JASE 2025;38:735. https://www.asecho.org/wp-content/uploads/2025/09/PIIS0894731725002925.pdf | Table 2 abbreviations, Table 6 measurement names, Table 7 segments, Tables 8 to 10 severity and descriptor words | Copyright Elsevier for ASE. No open licence. Vocabulary only. For Atul's legal review | Dec 1: a text conversion that stopped at the RVSP row of Table 10. Dec 2: the publisher's PDF, supplied by Atul, read in full (Tables 1 to 18); the Dec 1 words were checked against it. The PDF is not kept in the repository | Dec 1 and Dec 2, 2026 |
| `ASE2015` | Lang et al., chamber quantification, JASE 2015 | Two LV geometry terms (concentric remodelling, eccentric hypertrophy) as printed on the figure EchoGuide already shows | Copyright ASE. Vocabulary only | From EchoGuide's typed reference data (`calc/refdata.py`), not re-fetched | Dec 1, 2026 |
| `VA-EE` | VA EchoExtractor (Patterson et al. 2017), copy at github.com/wcmc-research-informatics/EchoExtractor, `src/main/resources/` | Synonyms from `dictionary.csv` (502 rows), grade-word forms from `qValues.regex`, units, anatomy words. Copies filed in `sources/va-echoextractor/` | Apache 2.0 (stated in the project's `pom.xml`; the repository has no LICENSE file). Attribution required | Raw files downloaded. The VA's own repository could not be reached from here; this is the copy the research doc names | Dec 1, 2026 |
| `MEDSPACY` | medspaCy `resources/en/context_rules.json` | Trigger phrases for possible, hypothetical, historical and family context, used as the guard list; the plain negation words "no", "without", "no evidence", "absence of" | MIT (LICENSE filed in `sources/`) | Raw file | Dec 1, 2026 |
| `PYCONTEXT` | pyConTextNLP `KB/lexical_kb_05042016.yml` | Trigger phrases (probable, ambivalent, historical, future, hypothetical, indication) for the guard list | Apache 2.0 (stated in `setup.py`; no LICENSE file in the repository) | Raw file | Dec 1, 2026 |
| `AJ-TEMPLATES` | Atul Jaidka's own hand-made Cerebrum template phrases, supplied Dec 2, 2026 ("template phrase list, NOT from any patients"). Filed as `sources/aj-templates/phrase-list-2026-12-02.txt` | Everyday report wording, abbreviations and phrase shapes; the mapping of several phrases to findings (listed below and in the questions file) | Atul's own work | Raw file. This is separate from his 20 patient reports, which stay a sealed scoring set | Dec 2, 2026 |
| `AJ-FINDINGCODES` | St. Joseph's echo reading templates: the finding-code sentence list Atul supplied on Dec 3, 2026 (about 950 stock sentences with blanks and pick-lists; no patient data). Atul, Dec 3: "St Joseph echo reading templates". It is the hospital echo lab's wording; Atul is the director of that lab and approved its use (Dec 3: "I'm the director of the SJ echo lab so it's okay"). | Vocabulary only (single words and short terms); the list itself is not kept in the repo | First pass Dec 3: function words, finding names read as other findings, measurement names, prosthesis types, study quality, comparison. One tag, so all of it can be removed in one step. |
| `AJ-TERMS` | Terms Atul listed in the project thread on Dec 10, 2026 for the ASE 2025 diastolic exclusions: "heart transplant, cardiac transplant, mitral valve repair, mitral valve replacement, TEER, MitraClip, prosthetic mitral valve, bioprosthetic mitral valve, mechanical mitral valve" (his own words, no patient data) | Six whole terms read as other findings (heart transplant, cardiac transplant, mitral valve repair, mitral valve replacement, TEER, MitraClip) plus "mitral TEER"; the three prosthetic mitral valve terms were already read as a mitral prosthesis (ASE2002/ASE2025) | Atul's own work | Typed by Atul in the thread | Dec 10, 2026 |
| `EG` | EchoGuide's own | Plain-English frame words (the, is, there is, and, with ...) and the conventions listed below | EchoGuide | Written for V2 | Dec 1, 2026 |

## EchoGuide's own conventions in V2 (for Atul to approve)

These are choices the sources do not print. Each is marked in the code.

| Word or rule | How V2 reads it | Why it is a convention |
| --- | --- | --- |
| "function" alone, for a ventricle ("normal RV size and function") | systolic function | ASE lists systolic and diastolic function separately |
| "preserved" function | normal | The VA files list the word; ASE prints "normal" |
| trivial, physiologic, minimal, insignificant regurgitation | trace | ASE 2025 names these as older words and recommends "trace" in their place |
| A range for a chamber, its function, a wall, the aorta or the RVSP ("mild to moderately dilated") | the worse word as the value (`v`), and since Dec 25 the milder end beside it (`lo`) | Rule of the shared vocabulary (`calc/reporttext.js`). Atul, Dec 25, on how "moderate to severe" is compared: "It agrees with both of its ends" |
| "no LV dilatation" | normal size | Not printed as such |
| A value word before a list carries on ("mild MR and TR", "no AS or AR") | applies to each item | Plain English reading |
| "No thrombus / mass / vegetation / ASD ...", "No inter-atrial shunt", "No coarctation" | an "other finding" (changed Dec 2; before that, no finding stated) | Atul, Dec 2: "keep as other findings" |
| "No significant" / "No hemodynamically significant" regurgitation, stenosis or pericardial effusion (Dec 2) | none. On anything else the sentence is left unread | Atul, Dec 2: "none or trace"; the vocabulary takes one value and none is used. The phrase is on the open-source hedge list, so this is a deliberate exception |
| "LVEF greater than 55%", "EF >55%" (Dec 2) | the number as a lower bound: agrees when the measured LVEF is above it. "Less than" and other measurements are left unread | Atul, Dec 2. Needed a small addition to the shared code (`gt` on an LVEF statement, in `calc/reporttext.js` and `calc/stoplight.js`); V1 reads "EF >55%" as normal function |
| A sentence of only measurement names, numbers and units | no finding stated | The numbers are the measurements' job |
| A section heading that is one structure ("Mitral Valve") | supplies the structure for sentences under it | Report layout, not a guideline rule |
| IVC size together with its collapse (added Dec 2) | normal size + normal collapse = normal RA pressure; dilated + poor collapse = elevated RA pressure; one alone, or a mixed pair, is left unread | The vocabulary has no IVC domain; this follows its RA pressure note. Intermediate pairs are deliberately not placed |
| Pulmonary artery size (added Dec 2) | normal = no finding stated; dilated = an "other finding" | No pulmonary artery domain in the vocabulary |
| Prosthetic valve (added Dec 2) | "bioprosthetic / mechanical <valve>" = prosthesis present; "normally / abnormally functioning" = normal / abnormal. A sentence that also grades regurgitation or stenosis of any valve is left unread | Prosthetic lesions are graded on different charts from native valves |
| Mitral valve prolapse; thickened leaflets or cusps (added Dec 2) | valve structure abnormal. "No prolapse" is left unread | The vocabulary has structure normal/abnormal only |
| Pseudonormal or restrictive filling pattern (added Dec 2) | diastolic dysfunction stated, no grade taken from the word | ASE 2025 grades by its chart, not by these older pattern names |
| Hyphens (added Dec 7) | a hyphen joining two words reads as a space ("Grade-I" = "grade I", "BSA-indexed"); a hyphen in a listed phrase also matches a space; number ranges (60-65%) unchanged | Spelling, not meaning (Atul, Dec 7) |
| A bracket repeating the value (added Dec 7) | "Grade I (mild)", "Mild (grade I)": the bracket is dropped when it says the same grade (grade 1/2/3 = mild/moderate/severe); a bracket that disagrees leaves the sentence unread | Restatement, not a second finding (Atul, Dec 7) |
| "not dilated", "not enlarged", "non-dilated", "nondilated", "non-enlarged" (added Dec 7, tag EG) | normal size, for the structure named (LV, RV, LA, RA, aortic root, ascending aorta). Whole phrases only: "not" alone is still an unknown word, so "not severely dilated", "not reduced", "not severe" and "not stenotic" stay unread | Atul, Dec 7: "Do 1 and 2" (step 2 of the fix for the Match window offering "Dilated" for "is not dilated"; found in an outside code review). "Not reduced" and "not severe" are left unread because they do not say what the grade is |
| "indexed", "BSA-indexed", "indexed to BSA / height" (added Dec 7, tag EG) | passed over; the grade is read as written and compared with EchoGuide's own grade (for the aorta: absolute diameter by sex, Table 14) | Atul, Dec 7: "Keep grading by absolute and sex"; same as "indexed to body surface area" from his template |
| List markers (added Dec 8) | a "--", "-", "•", "*", "·" or ">" at the start of a sentence is passed over, with or without a space after it | Layout, not meaning (Atul, Dec 8, from his stress template) |
| Plurals (added Dec 8) | the plural of a finding word ("sizes", "dimensions") reads as the word | Spelling (Atul, Dec 8) |
| "atrial" alone (added Dec 8, tag AJ-TEMPLATES) | both atria, like "biatrial" ("Normal atrial sizes") | Atul's stress template, Dec 8 |
| "Tricuspid aortic valve" (added Dec 8) | a three-cusp aortic valve (structure normal), like "the aortic valve is tricuspid" | Atul, Dec 8 |
| Not built (Atul, Dec 8) | a lesion sentence with no valve ("Trace regurgitation.") does not take the valve of the sentence before | Atul: "how will it know when the next valve is started? maybe we leave this for now" |
| A number beside a finding (added Dec 8) | a single number with a unit, in brackets or after "of", goes with the finding when its vocabulary takes a number in that unit: RVSP and RAP in mmHg, LVEF in %, the aorta in mm or cm ("Normal RVSP [34mmHg]" = normal, 34); a range, "> 35" or another unit is still dropped | Atul, Dec 8; the Stoplight compares the grade and the number |
| A bracket naming a measurement (added Dec 8) | "[LVEF 60%]", "(RVSP 34 mmHg)": its own clause, read by number; any other measurement name with its number ("[LAVI 40 ml/m2]", "(mean gradient 25 mmHg)") is set aside and the sentence is read on its grade | Atul, Dec 8: the measurements are the source for those values |
| Quotation marks, invisible characters (added Dec 8) | passed over | Layout, not meaning |
| A contrast lead-in (added Dec 10) | "After administration of Definity contrast, …", "Following the injection of Optison contrast, …", "With echo contrast, …": one frame word, so the rest of the sentence is read as usual; on its own it states nothing. Agents: Definity, Optison, Imagent (the St. Joseph's finding codes); agitated saline is left out (a bubble study is a finding of its own) | Atul, Dec 10: it says how the study was done, not what it showed |
| "appear" (added Dec 10) | read like "appears" ("size and systolic function appear normal") | pyConText lists "appear" as a hedge but not "appears", which V2 has always read; Atul, Dec 10: the two are the same word |
| "no evident" (added Dec 10) | none, like "no" ("There were no evident wall motion abnormalities" = no RWMA). "No obvious" stays a hedge (pyConText) | Atul, Dec 10; medspaCy reads "are not evident" as plain negation |
| Spaces (added Dec 10) | a double space, tab or non-breaking space between words counts as one space | Layout, not meaning: reporting apps and templates leave double and non-breaking spaces (the finding codes have "with  _") |
| Measurement-only sentences with a slash pair or a method (added Dec 10) | "AV peak/mean gradient measures 17/9 mmHg", "AVA(VTI)=1.9 cm²", "MVA (PHT) 1.5 cm²": no finding (the measurements are the source). "Peak/mean gradient" names the two ASE measurements at once; "X/Y" is two values and is kept only in a measurement-only part (beside a finding it leaves the part unread: "LVEF 55/60%"). A method in brackets (VTI, Vmax, PHT) may sit between a measurement name and its number | EchoGuide's reading of the slash, Atul, Dec 10 |
| "Borderline mild" stenosis (added Dec 10) | mild, for a stenosis only ("borderline mild aortic stenosis" = mild AS). "Borderline" alone, or before regurgitation, RAP, LV mass or anything else, stays a hedge | Atul, Dec 10 (decision card: "Read it as mild AS"); ASE prints no borderline AS grade, so this is EchoGuide's reading. Against a calculator "No AS (sclerosis column)" it is yellow, as for mild AS |
| "Borderline" (added Dec 12) | for the size of the LV, RV, LA, RA, aortic root or ascending aorta ("borderline dilated", "borderline enlarged", "borderline LA enlargement"): **borderline**, compared with EchoGuide's band: agrees when the measurement is above the upper limit of normal by no more than 5% (or at the aorta's own borderline, exactly the upper limit); normal or more than 5% above is yellow; moderate or severe is red. For any other graded finding "borderline" and "borderline mild" are read as **mild** (borderline AS = mild AS, borderline LVH = mild LVH, borderline pulmonary hypertension = mild). Where the finding takes no grade (LV mass, RAP alone) the sentence stays unread | Atul, Dec 12 (decision cards "Read it as borderline dilated", "Chambers too", "Up to +5% only, aorta too"; "treat borderline as mild when no established borderline"; "5% is cutoff for all borderline for chambers"). ASE prints no borderline grade: EchoGuide's convention |
| "Multiple jets", "jets" (added Dec 12) | a detail word that changes no reading, like "jet", "eccentric" and "central" ("Mild to moderate aortic regurgitation with multiple jets" = mild to moderate AR) | Atul, Dec 12 (decision card: "Yes, read past it"); EchoGuide's reading |
| "LV dysfunction" with no "systolic" or "diastolic" (added Dec 2) | reduced LV systolic function | The VA files list it as a synonym; ASE names the two separately |
| "medium" pericardial effusion (added Dec 2) | moderate | ASE 2025 Table 10 prints small, medium, large; the shared vocabulary says moderate |
| "massive", "torrential" (added Dec 2) | severe, and only for tricuspid regurgitation; on anything else the sentence is left unread | ASE 2025 Table 8 names them as subgroups of severe TR; the vocabulary has no grade above severe |
| "ectatic", "ectasia" (added Dec 2) | dilated | ASE 2025 Table 9 defines ectasia as enlargement of a tubular structure |
| "abnormal" (added Dec 2) | read only for diastolic function (abnormal), regional wall motion (present) and valve structure; "abnormal LV systolic function" and "the aortic valve is abnormal" are left unread | The word alone carries no grade |
| "sclerotic" valve (added Dec 2) | sclerosis present | ASE 2025 Table 9 |
| Interatrial septum, left atrial appendage, pulmonary veins, hepatic veins (added Dec 2) | "normal" = no finding stated; anything else is left unread | No domain in the vocabulary |
| A structure called just "normal" (from Atul's templates, Dec 2) | a chamber: size normal; aortic level: size normal; a valve: structure normal; pulmonary artery, pericardium: no finding stated | Atul, Dec 2: "normal implies normal size"; LV and RV alone are now read as size normal too |
| "Mild / moderate / severe diastolic dysfunction" (Dec 2) | Grade 1 / 2 / 3 | Atul's templates pair them with impaired relaxation / pseudonormal / restrictive. Confirmed by Atul, Dec 2 |
| "Aortic valve is tricuspid", "trileaflet", "opens well" (Dec 2) | aortic valve structure normal ("opens well" alone: no finding stated); with "thickened" or "sclerotic" only the abnormal statement is kept | Atul, Dec 2: "normal structure" |
| IVC collapse "more than 50%" / "less than 50%" (Dec 2) | normal / poor collapse; a mixed size and collapse pair = intermediate RA pressure; a written RA pressure number is kept with the statement | Shared vocabulary has normal, intermediate, elevated |
| A finding that is the whole sentence ("Mitral annular calcification.", "Septal bounce") (Dec 2) | an "other finding" | Before Dec 2 a bare finding was left unread |
| "(38mm)" after an aortic level (Dec 2) | kept as that level's diameter as written; any other bracketed measurement is passed over | Rule of the shared vocabulary |
| "Basal septal hypertrophy" (Dec 2) | septal hypertrophy; "sigmoid septum" and "upper septal hypertrophy" are other findings | Note in the shared vocabulary |
| "No mitral valve prolapse" (Dec 2) | no finding stated | It does not say the valve is structurally normal |
| Size "at the upper limit(s) of normal" (Dec 2) | normal | Atul, answer 8 |
| "Trace to mild", "trivial to mild" regurgitation; "slightly" (Dec 2) | mild | Atul, answers 10 and 17 |
| "PE" (Dec 2) | pericardial effusion; "small-moderate" = moderate, "moderate-large" = large | Atul, answer 11; the range takes the larger word, as elsewhere |
| "Tiny" pericardial effusion (Dec 2) | trivial | Atul, Dec 2 |
| "Massive" atrial enlargement; "critical" stenosis (Dec 2) | severe | Atul, answers 12 and 13 |
| "Low gradient AS"; "right ventricular hypertrophy" (Dec 2) | other findings | Atul, answers 13 and 16 |
| "Global hypokinesis", a "hypokinetic" ventricle with no wall segment named (Dec 2) | reduced systolic function; "with regional variability" adds a wall motion abnormality | Atul, answers 14 and 15 |
| One structure "not well visualized / not well seen" (Dec 2) | no finding stated, and not a study limitation; "Technically difficult study" is a study limitation | Atul, answer 18. A made-up trap sentence written before his answer counts this as a wrong reading |
| "Unable to assess RVSP due to absent TR jet", "Insufficient tricuspid regurgitation to determine pulmonary pressure" (Dec 2) | RVSP not assessed | Atul, answer 20. Read as whole phrases, a deliberate exception to the hedge list |
| Similar insufficient-TR wording (Dec 3): `(?:there (?:is|was) )?(?:insufficient|inadequate|not enough|no) (?:tricuspid regurgitation|tricuspid regurgitant|tr)(?: jet| signal| doppler signal)?(?: detected| present)? (?:to|for) (?:determine|estimate|assess|calculate|measure) (?:the )?(?:pulmonary (?:artery )?(?:systolic )?pressures?|pa (?:systolic )?pressures?|pasp|rvsp|(?:rv|right ventricular) systolic pressure)` and three more shapes in `lexicon.js` ("The TR jet was insufficient to estimate…", "Unable to estimate RVSP due to…", "RVSP could not be estimated…"); the template's "There was insufficient TR detected to calculate RV systolic pressure" (AJ-FINDINGCODES) "no TR jet for assessment of RVSP" and "Tricuspid regurgitation jet signal is inadequate to reliably assess the RVSP, but there are no secondary signs to suggest … pulmonary hypertension" (AJ-TEMPLATES; Atul, Dec 3: "treat this as the others") | RVSP not assessed | Atul, Dec 3: "insufficient tricuspid regurgitation to determine pulmonary pressure or a similar phrase". The variants are EchoGuide's own (tag EG); Atul saw the list on Dec 3 and said to deploy; whole phrases only, like answer 20 |
| "<50%" and ">50%" written with the sign beside an IVC collapse; "<" before a number (Dec 16) | the same as "less than 50%" / "more than 50%" (tag EG); a bracket holding only a cut-off and unit, "(<2.1 cm)", is passed over like "(greater than 20 mm)" | Atul's screenshot of Dec 16: "Normal IVC size (<2.1 cm) and <50% collapse (RAP 8mmHg)" was read in part as a normal RA pressure |
| "Borderline ..." and "Grade 1 to 4 LV function" | left unread | Atul, answers 7 and 9 |
| "No significant valve disease"; "Normal echocardiogram" (Dec 2) | all valves: no significant disease; whole study: normal | The wording quoted in the shared vocabulary's own notes; read as whole phrases only |
| Method and jet-direction words (biplane, Simpson, visual, Doppler, eccentric, posteriorly directed jet) (added Dec 2) | passed over; they do not change the reading | They describe how, not what |

Left unread on purpose until Atul decides: "markedly" (ASE 2002 prints "markedly enlarged" for the right atrium), a structure called just "normal" ("the mitral valve is normal"), grades written 1+ to 4+, "wnl" for anything but a listed attribute, ">55%" style numbers.

## Sources waiting

| Source | Status |
| --- | --- |
| IntelliSpace finding-code export | Atul to find out whether an export exists and whether the site may share it. Philips' default statements are treated as Philips' until confirmed otherwise |
| Lower Mainland (BC) Siemens template | Needs a request from Atul to the named leads |
| EchoInfer supplement (CC BY article), MeSH, LOINC, NCI Thesaurus | Not fetched yet (hosts not reachable from this environment) |
| EchoPrime phrase file | Not opened; its origin is unstated. Not to be used until checked |
| EchoCardio-FMC-718 (Nipu MH, Mendeley Data v1, CC BY 4.0, DOI 10.17632/nvx2kchfyh.1) | In use since Dec 1 as outside TEST text only, never a word source; supplied by Atul, checksum matches the publisher's; not kept in the repository. Its page shows no ethics or consent statement |

Not used: MIMIC and its derivatives, EchoCLIP, SNOMED CT (restricted licences).

## Attribution owed when V2 ships
VA EchoExtractor (Apache 2.0), medspaCy (MIT, copyright 2020 medspacy), pyConTextNLP (Apache 2.0): name them and their licences in the site's credits.

- Rhythm (Atul, Dec 2, answer 19): "atrial fibrillation" / "sinus rhythm" stated plainly as the rhythm of the study are read as `rhythm`; any qualifier (no, history of, paroxysmal, prior, known, possible, a grade) leaves the sentence unread. Words from ASE 2025; surrounding function words are EchoGuide's own.

- St. Joseph's templates, Atul's answers of Dec 3: (1) a right atrial pressure called mildly, moderately, markedly or severely increased is read as elevated and never graded ("there is not a standard correlation"); borderline stays unread. (2) LV mass or mass index "increased" = LV hypertrophy with no grade; "normal" states nothing to compare; "borderline" stays unread. (3) Focal or diffuse thickening with preserved or restricted leaflet opening is not read as an abnormal valve: nothing to compare. (4) A gradient called normal or abnormal for a prosthetic valve = normal or abnormal prosthesis. (5) A prosthesis with a leak, thrombus, vegetation, rocking or limited opening = abnormal prosthesis only. (6) Sub- and supravalvular aortic stenosis are other findings, never aortic valve stenosis. (7) "Suggests" / "suggestive of" are read as stated; "cannot exclude", "suspected" and recommendations stay unread. (8) Stress, TEE and paediatric sections are not worked on for now.

- Study quality, contrast and rhythm lines (Atul, Dec 3, his Cerebrum templates): all are shown under No measurement to compare. Quality stated without a limitation = `quality`; technically difficult = study limitation; contrast used = other finding; bradycardia, sinus with extra beats, rhythm not assessable = `rhythm: stated`; only atrial fibrillation switches the calculator.

## V2.1 (Dec 25, 2026): nothing added to what V2 knows

The corrections of V2.1 add no word, phrase or synonym for a finding. The lists they add are in `reader.js`, not in `lexicon.js`, and are EchoGuide's own (tag EG), written from plain English and from the
stop words of V4 (`calc/reader4/PROVENANCE.md`), never from a report or from a held-back sentence:

| List | What it does |
| --- | --- |
| `TURNS`, `FLIPS`, `TAKEN`, `CHANGE`, `RANGE`, `EARLIER`, `ranged()` | Words and turns of phrase that hedge, take back, date, say why the study was done, or give a normal range: the sentence, or the part of it, stays unread |
| `TRACING`, `PAROXYSM` | Another test ("LVH on ECG"), and atrial fibrillation that comes and goes: stays unread. The rhythm on the ECG is read |
| `TITLE`, `elsewhere()`, `labelled()` | A label that is not known to open a finding ("Reason for study:", "Cath:"): it, and what goes on after it, stays unread |
| `OPENS`, `OPENING`, `RHYTHM`, `DEVICE` | Plain words of a label that only open a finding ("Conclusion:", "Color Doppler:", "Echo diagnosis:", "Underlying rhythm:", "Devices:"): passed over, as before |
| `DATE`, `GUIDELINES`, `TIMELESS`, `dated()` | A year or a date beside a finding: the sentence stays unread. The year of a guideline, or of an operation when only the prosthesis is read, does not count |
| `GRADEWORD`, `DENIALS`, `GRADES`, `misspelt()` | A grade or a "no" that V2 does not know, or that has a typing error: stays unread |
| `PASS`, `KIND`, `VALVULAR`, `WALLS`, `LEAFLET`, `SIZES`, `SHAPE`, `BEATS`, `HARMLESS` | Plain words V2.0 already passed over in a reading in part, and that change nothing ("However, ...", "resulting severe stenosis"): still passed over |

| Convention (Dec 25) | How V2.1 reads it | Who approved it |
| --- | --- | --- |
| A line of two-letter words only | "No MR.", "No AS or AR.", "EF 55%." are read. "LV" or "LA 38 mm" states nothing. Anything else ("AF.") is listed as unread. V2.0 skipped such lines without saying so | Atul, Dec 25: "Correct V2 now, show me first" |
| A finding under a heading for an earlier study ("Previous examination") | stays unread, and is listed | the same |
| A finding with a year or a date, or from another test ("Severe AS (2021)", "LVH on ECG") | stays unread: it is not this study's | the same |
| A finding after a label for the reason of the study ("Reason for study: Severe AS."), to the end of the line; and the line below such a title without a colon | stays unread, and is listed. Under a heading of its own it was already left out (V2.0) | the same |
| A device or an operation after its label ("Devices: LVAD in situ", "Surgery: mitral valve repair") | read as before: what was put in is still there. Any other finding after such a label ("Procedure: severe AS") stays unread | the same |
| "ms" after a number | milliseconds. "MS" in capitals, or "ms" after a grade, is mitral stenosis | the same |
| A grade before a regurgitation, then "with LA enlargement" | the grade is the regurgitation's only; the LA is dilated, with no grade | the same |
| "Paroxysmal", "episodes of", "runs of" atrial fibrillation | stays unread, now also in a reading in part | Atul, Dec 2 (answer 19) |
| A row of dots after a name ("Mitral regurgitation ..... mild") | what follows belongs to the name before the dots, so nothing is read from it | the same |
