# Reader V2: development log

**Who this record is for (Atul, Dec 2, 2026):** a paper, hospital or regulator review, and users and colleagues. All three, so it is kept to the strictest: every source with its licence, every score dated, every mistake, and every reading convention with who approved it.

A dated record of how V2 was built: each source added, each score, each mistake. Scores come from `node tools/reader-compare.mjs`.
"Sealed" = Atul's 20 de-identified test reports (482 sentences), read for counts only. "Handled" = sentences read or marked as stating no finding.

## Dec 1, 2026: start

**Decision (Atul).** Build the built-in reader again from outside sources only, beside V1, so its history is clean and documented. Measurements, grading and the shared vocabulary are unchanged.

**What the builder had seen.** This is not a blind build. Before writing V2, this session read the research doc (which quotes a few report sentences and names kinds of sentences V1 misses), and, while checking how a reader plugs into the page, saw the opening lines of V1's pattern file and its read() function. Nothing was copied, V2 uses a different design (word lists and a grammar, not whole-sentence patterns), and every V2 word names an outside source. But the builder knew roughly what echo sentences look like. A later, blinded pass is planned to extend V2.

**Design.** Every word of a sentence must be a known, source-tagged word; a small grammar puts structure + attribute + value together; anything unknown, hedged or unplaced leaves the whole sentence unread.

| Step | What was added | Source | Sealed: V2 handled | Reports needing no AI | V1 and V2 both read / same reading |
| --- | --- | --- | --- | --- | --- |
| 0 | V1 as it stands, for reference | n/a | V1: 459 of 482 (95.2%) | V1: 14 of 20 | n/a |
| 1 | Structures, attributes, value words, wall segments; the grammar; guard list | ASE 2002, ASE 2025, VA files, medspaCy, pyConText | 232 of 482 (48.1%) | 0 of 20 | 230 / 230 |
| 2 | Measurement names as "no finding" | VA dictionary, ASE 2025 Table 6 | 231 of 482 (47.9%) | 0 of 20 | 229 / 229 |
| 3 | Other findings from the ASE tree (thrombus, mass, ASD ...); two structures sharing one value | ASE 2002, ASE 2025 | 237 of 482 (49.2%): 236 read, 1 no finding | 0 of 20 | 233 / 233 |

**Mistakes found and fixed today (all on made-up sentences, before any use):**
- "Aortic sclerosis without stenosis" was read as no sclerosis: a "no" written after one attribute was applied to both. Fixed: it now belongs to what follows it.
- "No pericardial effusion or pleural effusion" recorded the pleural effusion as present: the "no" did not carry across the list. Fixed.
- "LVEF 55-60%" was unread: the percent sign was refused as not at a word edge. Fixed.
- The first scoring run showed 4 "different readings" that were not real: a sentence repeated in findings and conclusion was matched by position. Scoring now pools a repeated sentence by its text.
- Step 2 lost one sealed sentence (232 to 231). The cause is unknown because unread sealed sentences are not opened; most likely a measurement name now claims a word the grammar used.

**Where the two readers differ (1 sentence, opened under the sealed rule).** "No coarctation of the aorta." V1 records an "other finding"; V2 records no finding, because the sentence says something is absent. Left as it is for Atul to decide which reading the Stoplight should use.

**Reading the numbers.** V2 handles about half of what V1 handles on these reports, and no report is yet free of the fallback. V1 was written from these very reports, so 95% is its ceiling; V2 has never seen them. Where both read a sentence, they agree every time (233 of 233). V2 reads 3 sentences V1 does not.

**Trap sentences (same day).** 96 made-up trap sentences written in another thread (hedges, negation scope, fragments, plus plain sentences with their intended reading; branch `claude/project-thread-0unhzd`, `tools/reader3/traps.json`): V2 reads 31 correctly, leaves 65 unread, 0 wrong. They were written by a session that had read the older reader's patterns, so they are used as a test only and were not opened as a word source; they are not copied into this branch.

**Outside text (same day).** Atul supplied the open file (EchoCardio-FMC-718, CC BY 4.0, sha256 6e8b7bbc...4aa2, matching the publisher's). Only each report's free-text Impression is used, numbered items split into lines (`tools/reader2/prep-fmc718.py`): 718 reports, 2,688 sentences. Neither reader was written from this text.

| Outside text, 2,688 sentences | V1 | V2 |
| --- | --- | --- |
| Sentences handled | 844 (31.4%) | 1,487 (55.3%) |
| Reports needing no fallback, of 718 | 9 | 2 |
| Same reading where both read | | 807 of 807 |
| Read by this reader only | 1 | 680 |

The 680 sentences only V2 read were opened to check the readings (read sentences only; unread ones stay closed). They fall into 73 distinct sentence-and-reading pairs, all correct by inspection (Claude's check, not yet Atul's): mostly abbreviations from the ASE 2025 table ("Mild MR", "Moderate TR"), "LV systolic dysfunction" with a grade, "regional wall motion abnormalities present", pulmonary hypertension with a grade.

Limits of this test: the text is one Bangladeshi college's impression lines, short and repetitive (144 of the 680 are one sentence), so it says little about long findings paragraphs like Atul's. Its page shows no ethics or consent statement. The file is kept in the project's files, not in the repository.

**Not measured yet.** Whether V2's readings are right on Atul's reports where V1 does not read the sentence (3 sentences): there is no reference for those.

## Dec 2, 2026: more ASE and VA vocabulary

**Added** (all from `ASE2002`, `ASE2025` and `VA-EE`; no word from Atul's reports, from V1 or from the outside test text): LV cavity; leaflets and cusps for each valve; pulmonary artery; VA synonyms for pulmonary hypertension, PA pressure, RA pressure and LV dysfunction; pseudonormal and restrictive filling patterns; mitral valve prolapse; IVC size and collapse; prosthetic valves (bioprosthetic, mechanical, normally or abnormally functioning); method and jet-direction words. Seven new conventions are listed in PROVENANCE.md for Atul.

**Scores.**

| Set | Before (Dec 1) | After (Dec 2) | V1 |
| --- | --- | --- | --- |
| Sealed, 482 sentences: handled | 237 (49.2%) | 254 (52.7%) | 459 (95.2%) |
| Sealed: both readers read, same reading | 233 of 233 | 250 of 250 | |
| Outside (FMC-718 impressions), 2,688 sentences: handled | 1,487 (55.3%) | 1,487 (55.3%) | 844 (31.4%) |
| Outside: both read, same reading | 807 of 807 | 807 of 807 | |
| 96 made-up trap sentences: read correctly / left unread / wrong | 31 / 65 / 0 | 31 / 65 / 0 | 30 / 66 / 0 |

The one sealed difference is unchanged ("No coarctation of the aorta.": V1 an other finding, V2 no finding stated; waiting for Atul).

**Why sentences stay unread** (counts only, no sentence opened). Sealed, 228 unread: 153 contain a word V2 does not know, 42 are stopped by the guard list (hedged or historical wording, unread on purpose), 33 have only known words but the grammar could not place them. Outside, 1,201 unread: 1,143 unknown word, 25 guard, 33 grammar.

**Mistake caught before commit.** "Mitral valve is mechanical with mild regurgitation" was first read as a prosthesis plus plain mitral regurgitation. A prosthetic valve's regurgitation is not graded like a native valve's, so any sentence naming a prosthesis together with a regurgitation or stenosis grade is now left unread. Test added.

**Reading of the result.** The ASE term lists reachable here are close to used up: this batch moved the sealed set by 17 sentences and the outside set by none. Two thirds of what is left is vocabulary, not grammar. The next real gains need new word sources: Atul's own templates, the ASE 2025 tables not yet reached (Table 10 after the RVSP row, Tables 11 to 15), and the planned blinded pass.

## Dec 2, 2026 (later): the ASE 2025 PDF itself

**Source.** Atul supplied the publisher's PDF of the ASE 2025 reporting guideline. It was read in full, including the rest of Table 10 (prosthetic valves, pericardium, aorta, pulmonary artery, IVC, extracardiac, mechanical support) and Tables 11 to 15, which the Dec 1 text conversion had not reached. Tables 11 to 13 (manoeuvres, stress echo) and 16 to 18 (congenital, quality) gave nothing a resting adult report's findings need.

**Check of the Dec 1 words against the PDF.** Every word tagged ASE 2025 only was searched for in the PDF text. Two were not there and were removed: the abbreviation "RWMA" and "interatrial septal aneurysm" (the PDF prints "atrial septal aneurysm"). Both had come from the Dec 1 text conversion or the builder's own habit, not the source: exactly the fault this log is for.

**Added** (118 word forms, lexicon now 535): "abnormal"; massive and torrential (tricuspid regurgitation only); medium effusion; ectatic, ectasia; sclerotic; tethered, redundant, billowing, restricted leaflet motion; tamponade physiology; interatrial septum, left atrial appendage, pulmonary and hepatic veins; about 40 other findings from Tables 9, 10 and 14 (atheroma, plaque, LVOT obstruction, upper septal hypertrophy and so on); mechanism and method words; spelled-out measurement names from Tables 6 and 10. Six conventions added to PROVENANCE.md.

**Scores: no change.**

| Set | Before | After |
| --- | --- | --- |
| Sealed: handled | 254 (52.7%) | 254 (52.7%) |
| Outside: handled | 1,487 (55.3%) | 1,487 (55.3%) |
| Traps: read correctly / unread / wrong | 31 / 65 / 0 | 31 / 65 / 0 |

Unread sentences by reason, sealed: 152 unknown word, 42 guard, 34 grammar. Outside: 1,143 unknown word, 25 guard, 33 grammar.

**Reading of the result.** 118 more guideline words moved neither set by one sentence. The guideline vocabulary is now well covered; the words V2 is missing are not guideline terms. They are most likely the ordinary words reports are written with (verbs, linking words, locations, comparisons), which no guideline lists and which this build may not take from Atul's reports or from V1. Guideline lists alone will not get V2 much past half. The next gain needs a source of real report wording: Atul's own templates, or permission to use part of the public outside set as a word source with the rest held back for testing.

## Dec 2, 2026 (third entry): Atul's own template phrases

**Source.** Atul supplied his hand-made Cerebrum template phrase list (493 lines, 508 distinct sentences and labels, "NOT from any patients"). Filed in `sources/aj-templates/` and tagged `AJ-TEMPLATES`. This is the first source of real report wording V2 has been allowed.

**Two faults in V2 that the templates exposed.**

1. Since Dec 1, a bare label with no value word was read as normal: "LV size" gave LV size normal, "Ejection fraction" gave normal function, "RVSP" gave normal RVSP. The check "all the value words are of kind X" was true when there were no value words at all. Fixed; eight label tests added. Earlier scores may have counted a few such labels as read.
2. The VA list of measurement names contains long names such as "left ventricular wall thickness" and "left ventricular systolic". Longest-match made these swallow ordinary sentences, so "Normal left ventricular wall thickness" was unread while "Normal LV wall thickness" was read. A VA measurement name now counts only when its number follows.

**Added.** About 70 word forms and these grammar steps: a structure called just "normal"; "biatrial"; brackets holding only a measurement; "greater than / less than" inside a plain measurement; IVC collapse percentages with intermediate RA pressure; written aortic diameters and RA pressure numbers kept; the same grade word written twice in different words ("Trivial (physiologic)"); "but" as a joining word; a finding that is the whole sentence; prosthesis "with normal function". New conventions are in PROVENANCE.md; 22 questions for Atul are in the project file `reader2/template-questions.md`.

**Scores.**

| Set | Before | After | V1 |
| --- | --- | --- | --- |
| Sealed, 482 sentences: handled | 254 (52.7%) | 327 (67.8%) | 459 (95.2%) |
| Sealed: both read, same reading | 250 of 250 | 301 of 301 | |
| Sealed: one reads a finding, the other "no finding" | 1 | 23 | |
| Outside, 2,688 sentences: handled | 1,487 (55.3%) | 1,493 (55.5%) | 844 (31.4%) |
| Outside: both read, same reading | 807 of 807 | 807 of 807 | |
| Traps: read correctly / unread / no finding / wrong | 31 / 65 / 0 / 0 | 35 / 60 / 1 / 0 | 30 / 66 / 0 / 0 |
| Atul's template list: read / no finding / unread | | 220 / 17 / 271 | |

Sealed unread by reason: 93 unknown word, 42 guard, 20 grammar.

**The 23 finding-against-no-finding sentences** (opened under the sealed rule) are three wordings: "No inter-atrial shunt visualized by colour Doppler." (15 times) and "No coarctation of the aorta." (1): V1 an other finding, V2 no finding; "Aortic valve is tricuspid." (7): V1 structure normal, V2 no finding. All three are put to Atul (questions 2 and 3). First run of this batch also showed V2 dropping the bracketed aortic diameter and the RA pressure number that the shared vocabulary keeps; fixed before commit.

**Not done yet.** 271 template sentences are still unread: about 60 are labels or fragments that should stay unread, about 45 wait on Atul's answers, and the rest (prosthesis sentences with fill-in brackets, shunt and device sentences, "not well visualized", septal motion with a cause, AF) are the next batch.

## Dec 2, 2026 (fourth entry): second pass over the templates

**Added.** Prosthesis sentences with a "(type ..., size ...)" bracket, and the "It is well seated and is functioning normally" sentence after them (read only when the sentence before named a prosthesis); "gradients are within normal limits" as a measurement remark; a finding joined by "with" ("severe aortic regurgitation with flow reversal in the arch"); pacemaker and ICD leads; septal motion with a stated cause; malcoaptation; "pulmonary pressure"; a slash between two findings.

**Square brackets, and where the hint came from.** Another thread of this project reported that sentences from one of Atul's live tests put values in square brackets ("[42mm]"), which V2's tokenizer rejected. Square brackets are now read like round ones. This is punctuation, not a word, but the hint did come from Atul's report text and not from an outside source, so it is recorded here. No word was taken from those sentences.

**Scores.** Sealed unchanged at 327 of 482 (67.8%), same reading on 301 of 301. Outside 1,501 of 2,688 (55.8%), same reading on 807 of 807. Traps 35 read / 60 unread / 1 no finding / 0 wrong. Template list: 246 read, 23 no finding, 239 unread.

## Dec 2, 2026 (fifth entry): Atul's answers to questions 1 to 6

1. "No significant ..." regurgitation, stenosis, pericardial effusion: none ("none or trace"; none is used).
2. A finding named as absent ("No inter-atrial shunt", "No coarctation", "No ASD"): kept as an other finding. This reverses V2's Dec 1 convention and settles the one open difference from Dec 1.
3. "Aortic valve is tricuspid": structure normal.
4. A structure called just "normal": normal size (now LV and RV too).
5. Mild / moderate / severe diastolic dysfunction: Grade 1 / 2 / 3.
6. "LVEF greater than 55%" or ">55%": matched against a measured LVEF above 55. This is the first change outside `calc/reader2/`: an LVEF statement may carry `gt`, kept by validate() only when the quote says "greater than", "more than" or ">", and compared in `calc/stoplight.js` as measured above the number; the summary line then reads "LVEF greater than 55%". V1 never sets it, so the live reader behaves as before. Six stoplight checks added.

**Scores.**

| Set | Before | After | V1 |
| --- | --- | --- | --- |
| Sealed, 482 sentences: handled | 327 (67.8%) | 357 (74.1%) | 459 (95.2%) |
| Sealed: both read, same reading | 301 of 301 | 352 of 354 | |
| Sealed: finding against "no finding" | 23 | 0 | |
| Outside: handled | 1,501 (55.8%) | 1,501 (55.8%) | 844 (31.4%) |
| Traps: read correctly / unread / no finding / wrong | 35 / 60 / 1 / 0 | 35 / 60 / 1 / 0 | |
| Template list: read / no finding / unread | 246 / 23 / 239 | 271 / 10 / 227 | |

Sealed unread by reason: 79 unknown word, 25 guard, 21 grammar.

**The two sealed differences** are "Visual EF >55%." (twice): V1 reads normal systolic function; V2 reads the number as a lower bound, as Atul asked in answer 6. Intended. One more was caught on the way: "Aortic valve is tricuspid and sclerotic." first gave sclerosis plus structure normal; the structure statement is now dropped when the same valve has an abnormal one.

## Dec 2, 2026 (sixth entry): Atul's answers to questions 7 to 22

Built into the reader: 8, 10, 11, 12, 13, 14, 15, 16 (reader part), 17, 18, 20, 21. Left unread as he asked: 7, 9. Already the case: 22 (a prosthesis is read, is not compared with measurements, and goes to the summary statements). The conventions are in PROVENANCE.md.

**Not built, because they are outside the reader:**
- 16, second half: showing right ventricular hypertrophy on the RV line of the summary statements with RV size and function. That is the summary builder in `calc/stoplight.js`.
- 19: "the patient was in atrial fibrillation during the study" setting the calculator's atrial fibrillation switch and saying so. That is the Stoplight page, and the shared vocabulary has no rhythm statement yet.
- 21: the reader gives normal / intermediate / elevated from the ASE IVC pairs (3 / 8 / 15 mmHg). Whether the comparison uses those numbers is the shared comparison code, not checked here.

**Scores.**

| Set | Before | After | V1 |
| --- | --- | --- | --- |
| Sealed, 482 sentences: handled | 357 (74.1%) | 370 (76.8%) | 459 (95.2%) |
| Sealed: both read, same reading | 352 of 354 | 365 of 367 | |
| Outside: handled | 1,501 (55.8%) | 1,502 (55.9%) | 844 (31.4%) |
| Traps: read correctly / unread / no finding / wrong | 35 / 60 / 1 / 0 | 36 / 58 / 1 / 1 | |
| Template list: read / no finding / unread | 271 / 10 / 227 | 295 / 17 / 196 | |

Sealed unread by reason: 66 unknown word, 25 guard, 21 grammar. The two sealed differences are still "Visual EF >55%." (answer 6).

**The one trap now counted wrong** is "The aortic valve is not well visualized.": the trap set, written before Atul's answer 18, expects it never to be filed as "no finding"; V2 now files it so because he said one structure not seen well is not a study limitation. Left as he said, and put back to him: a sentence like this is then dropped without a mark.

**Later on Dec 2.** "Tiny pericardial effusion" is trivial (Atul). Sealed score unchanged at 370 of 482 (76.8%).

## Dec 2, 2026 (seventh entry): V2 becomes the built-in reader; V1 archived

**Decision (Atul).** "Let's move to V2 and archive V1, no further testing with V1." Made with V2 at 76.8% of sentences handled on his 20 reports against V1's 95.2%, and with AI analysis already turned off on the live site the same day, so a sentence V2 cannot read is listed for the user to check.

**Done on the branch (not deployed).** The page build inlines `calc/reader2/` where V1 was; the correction loop uses V2; V1 and its test moved to `calc/archive/` and are no longer run. Added so the made-up sample report is still read in full: "No significant valve disease" and "Normal echocardiogram", the wording quoted in the shared vocabulary's own notes.

**What this changes in the record.**
- V1-against-V2 agreement is no longer measured. Until today it was the only check on V2's readings of real report sentences (365 of 367 the same at the last run; the two differences were intended). From now on the checks are the made-up tests, the trap sentences and Atul's own review.
- The sealed rule loses its exception: with no second reader there is no disagreement to open, so his 20 reports are read for counts only.
- The tests of colours and summary statements on his reports still use V1's readings of them, recorded once in `tests/stoplight/v1-readings.json`. They test the comparison code, not a reader.

**Checked in a browser.** The sample report gives the same result as before the switch (2 different, 1 unclear, 9 agree, 3 with no measurement to compare, every sentence read). A made-up report in template wording was read except for one deliberately unknown sentence, which the page listed as "One sentence wasn't fully matched". The corrections tests (23) pass with V2.

## Dec 2, 2026 (later): rhythm, and two Stoplight changes Atul asked for

- Atul's answer 19 ("set calc to afib and note it did"): new statement domain `rhythm` (af, sinus). Words "atrial fibrillation" and "sinus rhythm" are in ASE 2025; the function words around them ("rhythm", "the patient", "during the study") are EchoGuide's own (tag EG). "No", "history of", "paroxysmal", "prior", "known", "possible" and a grade word leave the sentence unread, so they never switch the calculator. Stoplight sets the calculator's atrial fibrillation input from the statement and says so above the results.
- Atul's answer 16: right ventricular hypertrophy is written on the right ventricle line of the summary statements, after size and function, in the text's own words.
- Score on the 20 sealed reports: 374 of 482 sentences handled (77.6%; was 76.8%). The gain is rhythm sentences only. Tests: 705 reader checks, 261 Stoplight checks.

## Dec 3, 2026: finding-code sentence list (first pass, not deployed)

- Atul supplied a list of about 950 stock finding-code sentences with blanks and pick-lists (adult resting echo, stress, TEE, paediatric). Checked: no patient data. Its layout and wording (a billing code, device brand names) look like a reporting system's stock list, so Atul was asked where it comes from before any of it is deployed. Words taken from it carry the tag `AJ-FINDINGCODES`; the file itself is not in the repo yet.
- Scored by filling every blank with each pick-list choice: 1,012 adult resting sentences. Before: 383 handled (38%). After the first pass: 475 handled (47%). The 20 sealed reports are unchanged at 77.6%: this list is different wording from Atul's own.
- Mistake caught before it was committed: "right", "left", "this" and "both" were added as function words and made "Left ventricle is normal, right is dilated" read as a dilated left ventricle. Removed; both sentences are now in the must-not-read tests.
- Left unread on purpose: hedged wording ("suggests", "cannot be excluded", "suspected"), recommendations, and anything about a prosthesis together with another finding. About 150 of the remaining sentences need a reading decision from Atul (right atrial pressure words, LV mass, valve opening, masses, jet direction).
- Atul's answer the same day: the list is the St. Joseph's echo reading templates. Recorded as the hospital lab's wording (not Atul's personal work); EchoGuide takes vocabulary only and does not keep or publish the list.
- Atul's eight answers the same day (PROVENANCE.md lists them) were built: 530 of the 1,012 adult resting sentences are now handled (52%; 38% before the list arrived). The 20 sealed reports stay at 77.6%. "Suggests" is the first hedge word read as stated, on Atul's instruction; the guard test now names it as the one exception. Atul is the director of the St. Joseph's echo lab and approved the list as a source.

## Dec 3, 2026 (later): insufficient TR wording

- Atul: "insufficient tricuspid regurgitation to determine pulmonary pressure" or a similar phrase, when the report has a TR velocity, should be yellow and give the RVSP. Only his exact sentence and "Unable to assess RVSP due to absent TR jet" were read before; similar wording ("Insufficient TR to estimate RVSP", "RVSP could not be estimated", "Pulmonary pressure could not be estimated due to insufficient tricuspid regurgitation"…) was left unread. Added as whole phrases (tag EG, plus the hospital template's "There was insufficient TR detected to calculate RV systolic pressure" and his template's "no TR jet for assessment of RVSP"); seven made-up test sentences.
- His template's "Tricuspid regurgitation jet signal is inadequate to reliably assess the RVSP, but there are no secondary signs to suggest … pulmonary hypertension" was first left unread (second clause); Atul the same day: "treat this as the others", so the whole sentence reads as RVSP not assessed. He saw the list of variants and said to deploy.

## Dec 3, 2026 (later): Cerebrum study quality, contrast and rhythm lines

- Atul sent 13 more of his own Cerebrum template lines (filed in `sources/aj-templates/phrase-list-2026-12-03-quality-rhythm.txt`): "These should all go under the no measurement to compare section." Each is now read as a statement shown grey: new domain `quality` (Study quality), `rhythm: stated` for a rhythm other than atrial fibrillation or sinus, contrast use as an other finding, a technically difficult study as a study limitation. "Rhtyhm" is read as typed. The St. Joseph's "Study quality is good / adequate / fair" lines moved from no finding to `quality` to match.
- "Good." is a whole template line, so "good" alone is read as study quality; beside any structure or value word it is not read ("Good LV function", "LV function is good" are in the must-not-read tests).

## Dec 7, 2026: three general changes from two unread sentences

- Atul sent two sentences the reader left unread, "Grade-I diastolic dysfunction" and "BSA-indexed ascending aorta is mildly dilated [37mm]", and asked for the general reason rather than two new phrases. The reason: V2 matches each listed phrase exactly as it is spelled, and a sentence is read only when every word is known. Both were ordinary variants of known wording. A third case of the same family was found: "Grade I (mild) diastolic dysfunction" (two value words for one finding), the wording the physician page's own summary statements use.
- Built (Atul: "Deploy"): (1) a hyphen joining two words is a space, and a hyphen in a listed phrase also matches a space; (2) a bracket holding only a value equal to the one beside it is dropped (grade 1/2/3 = mild/moderate/severe), a disagreeing bracket stays unread; (3) "indexed", "BSA-indexed", "indexed to BSA/height" are passed over and the grade is compared as written; Atul: "Keep grading by absolute and sex".
- Not done, on purpose: loosening "every word must be known". Measured on the 20 sealed reports, passing over one unknown word would have read 3 more of 97 unread sentences, at the cost of possible wrong readings.
- Sealed score: 390 of 482 handled (80.9%; was 385, 79.9%). All 5 gains are diastolic grades written with a bracket (4 grade 1, 1 grade 2); no sentence read before changed its reading. Hyphen change alone: no change on the sealed set. Tests: 829 reader checks.

## Dec 7, 2026 (later): negated sentences (from an outside code review)

- Mistake found by an outside review (Gemini, of `main` at d211f38) and confirmed here with made-up sentences: the reader left "The left ventricle is not dilated." unread ("not" is not a known word), and the Match unread sentences window then offered **Dilated** for it, because the loose reading passed over "not" and the list of meaning-turning words (`TURN` in `calc/matching.js`) did not hold "not". The same happened for "LV systolic function is not reduced" (offered Reduced), "There is not severe aortic stenosis" (Severe) and "Probably moderate mitral regurgitation" (Moderate). A reader who pressed Yes would have recorded the opposite of the sentence.
- Built (Atul: "Do 1 and 2"): (1) `TURN` now holds no, not, non, none, never, n't forms, longer, probably, possibly, likely, borderline, suspected and similar: a passed-over one stops the suggestion. (2) "not dilated", "not enlarged", "non-dilated", "nondilated", "non-enlarged" are read as normal size (value `notdil`, whole phrases, tag EG). "Not" beside a grade, "not reduced" and "not severe" stay unread on purpose.
- Sealed score unchanged: 390 of 482 handled (80.9%); no sentence read before changed its reading. Tests: 855 reader checks, 11 matching tests.
- Same day, summary statements (physician page): "There is no thrombus." had been written as "Critical finding: There is no thrombus." The negation check in `calc/summary-statements.js` only knew "No …" at the very start of a sentence. A finding word now counts only where it is not negated (`stated()`); a finding beside a negated one ("No thrombus but a large vegetation is seen") is still a critical finding, where the old check dropped the whole sentence.

## Dec 8, 2026: Atul's stress echo template (list markers, plurals, "atrial", "tricuspid aortic valve")

- Atul sent his stress echo template (filed in `sources/aj-templates/stress-template-2026-12-08.txt`): most of it was not read. The main cause was the "--" at the start of each line: "--Normal" was one unknown word, so 9 of its 17 sentences failed on that alone. Others: "sizes" (plural), "atrial" with no left or right, "Tricuspid aortic valve" (taken as a second valve), "intra-atrial shunt" (vocabulary).
- Built (Atul: "fix the rest"): a list marker at the start of a sentence is passed over; the plural of a finding word reads as the word; "atrial" alone = both atria; "tricuspid aortic valve" = three cusps; "intra-atrial shunt" from his template, read like "interatrial shunt". The template now reads 14 of 17 sentences (was 6).
- Not built, Atul's decision: "Trace regurgitation." after a valve sentence taking that valve ("how will it know when the next valve is started?"). Left unread on purpose: "Biplane LVEF XX %" (a placeholder left in a finished report should be flagged).
- Sealed score: 397 of 482 handled (82.4%; was 390, 80.9%); the 7 gains are normal findings; no sentence read before changed its reading. Tests: 864 reader checks.

## Dec 8, 2026 (later): numbers in brackets

- Atul: "Normal RVSP [34mmHg]": the grade was read, the number wasn't. Cause: V2 dropped any bracket holding only a number and unit (brackets often hold cut-offs or ranges), except an aortic diameter. "Normal RVSP of 34 mmHg" was not read at all (a grade or a number, never both), and a bracket naming its own measurement ("[LVEF 60%]") left the whole sentence unread. The comparison code already handled a grade with a number for LVEF, RVSP, RAP and the aorta; only the reader lost it.
- Built (Atul: "yes make both changes"): a single number with a unit beside a finding is kept when the finding takes a number in that unit; a bracket naming LVEF, RVSP or RAP is its own clause, any other measurement name in a bracket is set aside. His second example, "Ascending aorta is mildly dilated [38mm]", was already read on its own; it failed only with a quotation mark or an invisible character before it, so those are now passed over.
- Sealed score: 399 of 482 (82.8%; was 397). The 2 gains are atrial sizes with a bracketed index; no sentence read before changed its reading. Tests: 875 reader checks.

## Dec 8, 2026 (later): study quality sections are not read

- Atul: "remove the stoplight trying to match/read statements under a study quality section". A section titled study, image, imaging, technical, echo or acoustic quality (or just "Quality"), and a line starting "Study quality:" or similar, is now skipped like the indication: not read, not compared, not listed as unread (`QUALITY`/`QLINE` in `calc/reporttext.js`). The page shows it faint.
- On the 20 sealed reports, 32 sentences sat in such sections; 21 of them had been listed as unread. The scoring tool now leaves them out like the indication: 388 of 450 handled (86.2%). No other reading changed. Tests: 878 reader checks.
- Consequence on the physician page: none. A limitation stated in a study quality section (e.g. "technically difficult study") is still kept, hidden from the Stoplight, so the summary statements keep their limited-study line.

## Dec 10, 2026: terms for the diastolic exclusions

- Atul listed nine terms for the ASE 2025 diastolic exclusions (heart transplant, cardiac transplant, mitral valve repair, mitral valve replacement, TEER, MitraClip, prosthetic, bioprosthetic and mechanical mitral valve). Six were new and are read as other findings, plus "mitral TEER" (source tag `AJ-TERMS`); the three prosthetic mitral valve terms were already read as a mitral prosthesis.
- Echo Stoplight uses these statements to set the diastolic exclusions (`ddExclText()` in `src/stoplight.js`). History words still stop a sentence ("History of heart transplant.", "Status post mitral valve repair." stay unread: the guard list), as do negations for the exclusion ("No mitral valve repair." is read but sets nothing).
- Sealed score unchanged: 388 of 450 handled (86.2%).

## Dec 10, 2026: four unread LV sentences from Atul (deployed as beta 2026-12-10d)

- Atul sent four stock sentences the reader left unread (no identifiers). Why, word by word: (1) the LV size and function sentence was readable except for its opening clause, "After administration of Definity contrast,": three words unknown, so the whole sentence was left unread. (2) The sigmoid septum sentence reads on typed text; the copy from the reporting app most likely had a double or non-breaking space, which no listed phrase matched. (3) "There were" and "evident" were unknown. (4) The LV mass and RWT sentence ("any other relative wall thickness") is left unread on purpose: its wording does not say what the RWT is.
- Built: a contrast lead-in is one frame word (PROVENANCE.md); "appear" is read like "appears" (it was on the hedge list, "appears" never was); "there were" (finding codes); "no evident" = no; any run of spaces, tabs or non-breaking spaces between words counts as one space.
- Sealed score: 389 of 450 handled (86.4%; 388 before). Tests: 916 reader checks, made-up sentences only.

## Dec 10, 2026 (later): unread LA and valve sentences from Atul

- Seven stock sentences, no identifiers. The LA size and aortic regurgitation sentences were read, but their bracketed value ("[44mL/m²]", "[602ms]") was dropped from the quote, so the page showed that part as unread; the quote now takes in a dropped bracket. The four measurement-only sentences ("AV/MV peak/mean gradient measures X/Y", "AVA(VTI)=", "MVA(VTI)=") were unread because of the slash pair, "peak/mean" and the method bracket; they are now "no finding" (PROVENANCE.md). "Borderline mild aortic stenosis": Atul chose "Read it as mild AS"; "borderline mild" is read as mild for a stenosis only, and "borderline" stays a hedge everywhere else.

## Dec 12, 2026: borderline dilated aorta

- Atul: "Borderline dilated ascending aorta (37 mm)" was not read. Cause: "borderline" is on the open hedge list (pyConText, AMBIVALENT_EXISTENCE), and a sentence with a hedge word is left unread on purpose. Atul chose "Read it as borderline dilated" (decision card): "borderline dilated" and "borderline enlarged" are read for the aortic root, the ascending aorta and "aorta" only (tag EG, PROVENANCE.md); anywhere else "borderline" stays a hedge. ASE prints no borderline aorta grade: EchoGuide's convention, matching the calculator's own "Borderline dilated" at exactly the upper limit.
- Change grade offers "Borderline dilated" for the aorta, written "Borderline dilated ascending aorta." / "Borderline dilated aortic root.".
- Atul: "Mild to moderate aortic regurgitation with multiple jets." was not read: "multiple" and the plural "jets" were unknown words. "Multiple jets" and "jets" are now detail words that change no reading, like "jet" (EG, PROVENANCE.md).
- Same day, Atul ("Chambers too, read as mild"): "borderline dilated" / "borderline enlarged" LV, RV, LA or RA is read as mildly dilated.
- Later the same day (Atul: "treat borderline as mild when no established borderline"; "5% is cutoff for all borderline for chambers"; aorta too): chamber and aorta size "borderline" is read as borderline and agrees when the measurement is above the upper limit by no more than 5% (`borderline()` in `calc/stoplight.js`, EchoGuide's band); every other graded "borderline" is mild. Sealed readings changed only where a sentence had been unread.
- "Mild-moderate" and "moderate-severe" with a hyphen or dash and no "to" are read as the ranges (EG). Atul's example "There are multiple jets and overall mild-moderate mitral regurgitation" is now read whole.
- **Read in part (Atul, Dec 12: "if it reads a partial phrase and then sentences go on to describe more, read the phrase"; decision card "Yes, and mark it read in part")**: on the Stoplight pages a sentence the reader leaves unread is read loosely, as Match unread sentences suggests (unknown words passed over; guard words and a passed-over negation, hedge or history word still stop it; never a grade not written). Such statements are `by: 'part'`, shown with a dotted outline in the text and "Read in part" with the words passed over (`readLib()` in `src/stoplight.js`). The reader itself (`read()`) is unchanged, so proposed wordings and Change grade still need every word read. The sealed score below counts only whole readings.

## Dec 16, 2026: "<" signs (Atul's screenshot)

- Atul sent a screenshot of the RA pressure row: "Normal IVC size (<2.1 cm) and <50% collapse (RAP 8mmHg)" was tagged Read in part and coloured red against an RA pressure of 8 mmHg (intermediate). Cause: the reader knew ">" as a sign but not "<", so the whole sentence was refused; read in part then passed over "<2.1" and "<50%", which left "Normal IVC size and collapse (RAP 8)" and gave a normal RA pressure. **A wrong reading, not only a wrong tag**: the dropped "<50%" was what made the collapse poor.
- Fixed: "<" is a sign like ">" (a bracket holding only "<2.1 cm" is passed over like "(greater than 20 mm)"), and "<50%" / ">50%" are read as "less than 50%" / "more than 50%" (EG, PROVENANCE.md). The sentence is now read whole: intermediate RA pressure, 8 mmHg, which agrees with the measurements (green). Three made-up test sentences added. Sealed score unchanged (395 of 450 read, 87.8%). Nothing in the grading changed.

## Dec 24, 2026: V4 starts from here

V4 (`calc/reader4/`) is a copy of V2 with a much larger vocabulary and more sentence shapes, for reports from many centres. It is on the reading test page only. V2 itself did not change and stays in the main Stoplight and the download. V4 found several wrong readings that V2 still has; they are listed in `calc/reader4/DEVLOG.md`.

## Dec 25, 2026: V2.1, wrong readings corrected

- Atul, on a decision card: "Correct V2 now, show me first". Only V2's wrong readings are corrected, he sees every kind of change, and nothing reaches the main Stoplight or the download without a separate yes. The vocabulary did
  not change, so this is V2.1, not a new version.
- **What was wrong.** V2.0 passed a value, a "no" or a structure on to the finding beside it more freely than a sentence allows: "Global hypokinesis, AR none" was read as a normal LV function. When it read a sentence in part it could
  pass over the very word that carried the meaning: "LVEF 35% (normal 52-72%)" was read as a normal LV function, "LA appendage dilated" as a dilated LA. Both can colour a row green that should not be.
- **What changed.** V4's safeguards, written again in V2's own code (`calc/reader2/reader.js`): `scope()`, `borrow()`, `mixed()` and `clash()` for whole readings, `passed()` for readings in part, and `ranged()`, `CHANGE`, `TAKEN`, `EARLIER` and `older()`
  for normal ranges, changes over time, turns of phrase and earlier studies. Where a value could belong to either of two findings the sentence stays unread.
- **What did not change.** No word or phrase was added to what V2 knows: the new lists only hold words that stop a reading, and plain-English words that were passed over before and still are. A sentence V2.0 left unread is still unread, with
  two exceptions. A line of two-letter words ("No MR.", "EF 55%.") was neither read nor listed, and is now one or the other. And a finding is now read in part where V2.0 gave up only because of a number beside it: milliseconds ("Dilated LV with
  QRS 160 ms."), the grade of the diastolic dysfunction beside another number ("Grade 1 diastolic dysfunction, E/A 0.7, DT 240 ms."), or a leftover LVEF ("Bioprosthetic aortic valve, normal function, LVEF 55%."). V4 reads as it did: its own
  code is untouched. The copy of the shared text file it uses has the new lines for a finding's place, and the shared page code one new condition (`elsewhere`, below); both do nothing without V2.1.
- **A finding that was lost.** The page looks for a finding's words in the report, and took the first place where they stand. When the reason for the study says the same ("Severe AS." under Indication, and again under Findings), the
  finding was placed there, left out as "from the indication section", and not listed as unread. When the same words came earlier in an unread sentence ("Possible mild MR."), those words were coloured instead. V2.1 says where each finding
  stands (`at`), and `validate()` in `calc/reporttext.js` uses that place. It is as old as V2, and was seen only in the pictures made for Atul.
- **The 15 kinds of wrong reading**, with 158 made-up examples (what V2.0 said and what V2.1 says), are in `tools/reader2/wrong.test.mjs`, which `tests/run_all.sh` runs.

| Set (sentences) | V2.0: right / wrong | V2.1: right / wrong | How it was used |
| --- | --- | --- | --- |
| Open development set (528) | 20 wrong | 1 wrong (only less specific), 1 right one lost | Opened while correcting |
| Held-back set (668) | 28 wrong | 0 wrong, 7 right ones lost | Counts only |
| Held-back exam (273) | 4 wrong | 0 wrong, 1 right one lost, 2 more read | Counts only |
| Last exam 1 (320), by a helper that had not seen the reader | 95 / 24 | 92 / 7 | Counts and codes only. The kinds behind the 7 were then corrected with made-up sentences, so a later score on it is no longer fair |
| Last exam 2 (320), by another such helper | 80 / 16 | 73 / 1 | Counts and codes only. The one: "... moderate and mild respectively". Corrected since |
| Every pair of 115 plain findings, 10 joining words (124,480) | 94,227 / 1,628 | 94,928 / 4 | The answer is what each finding says alone. 758 wrong ones are now right, 199 right ones are now unread, 30 read less. The 4 lack only a number |
| Typing errors (5,456) | 1,158 wrong or incomplete | 9, harmless | The same finding with one letter wrong, left out or doubled |

- Saved reports (20, counts and codes only): the same 395 sentences are read whole, 2 that were read in part are now unread, and none is read differently. None of their 449 findings stood in the wrong place.
- Public reports (3,047 sentences, counts and codes only): 10 sentences read in part are now unread. 267 short lines that were skipped are now read, 266 of them an LVEF ("EF 55%."), and 8 are listed as unread. In 5 reports a finding was coloured in
  an earlier sentence with the same words and now stands in its own. No other reading changed.
- **Mistakes on the way.** The first versions were too strict, and the held-back sets did not show it: "However, moderate MR", "On colour flow imaging, ...", "Mild MR and TR, AS severe", "RV basal diameter normal" and "The aortic valve is
  calcified with resulting severe stenosis" had become unread. They were found with 95 everyday phrases, 270 single words and all pairs of known findings, put back, and are in the test as right readings that must stay.
- **Found late.** 330 more tricky sentences, written while reviewing the finished code, showed slips that no earlier set held: a finding with the year of an older study ("Moderate MR in 2019", "Severe AS (2021)"), another test's finding
  ("LVH on ECG", "Chest x-ray shows an enlarged LV"), "severe AS per patient", ">mild MR", "≥ moderate MR", "MR mild/mod" and "normal-ish". All are now left unread. The year of a guideline ("by ASE 2016 guidelines") changes nothing, and
  neither does the year of an operation when only the prosthesis is read.
- **Two kinds found last, with what they switch.** A finding in the text also sets the calculator (atrial fibrillation, mitral stenosis, severe primary MR, a prosthesis and others). A check of just those findings, on 3,400 made-up sentences, showed
  two kinds of wrong reading that no set held:
  - *Milliseconds read as mitral stenosis*: "Mild LVH, QRS 150 ms" gave mild mitral stenosis, "Severe AS, ejection time 340 ms" severe mitral stenosis. Both also stopped the diastolic grade. V4 does not have it.
  - *The reason for the study on one line*: "Reason for study: Severe AS.", "Indications: Atrial fibrillation.", "Cath: severe AS." were read as findings of this study, because the words before the colon were passed over. V2.1 reads after a label only
    when every word of the label is known or merely opens a finding ("Conclusion:", "Echo diagnosis:", "Color Doppler:"). What follows on the same line, and the line below a title without a colon ("Reason for study"), belong to
    the label too: V2.1 leaves them unread and marks them `elsewhere`, so that the page does not read them in part. V4 leaves the first sentence unread, but still reads "Severe AS." in "Reason for study: Dyspnea. Severe AS.".
  - Atul's rule of Dec 2 that "paroxysmal" atrial fibrillation is not the rhythm of this study held only for whole readings. In part it was still read. Corrected, and with it "Candidate for MitraClip" and "Query constriction", which switched the
    calculator as well.
- **Put back.** The corrections for the 330 sentences had themselves made everyday right readings unread: "Atrial fibrillation on ECG", "LA 4.2 x 5.1 cm, mildly dilated", "Severe MR with flail P2", "Severe AS, averaged over 5 beats", "Severe LV
  dysfunction with global hypokinesis", "Conclusion: Normal LV size and function". They were found with 1,058 new everyday sentences and 4,860 ways to open a line, and are in the test as right readings that must stay. The last ones put back set
  the calculator: "Underlying rhythm: atrial fibrillation", "ECG tracing: atrial fibrillation", "Devices: LVAD in situ", "Surgery: mitral valve repair". Of the 1,058, V2.0 reads 783, V2.1 778 and V4 839. Of the 21 where V2.1 says less, 9 lose the false mitral stenosis of the milliseconds and 12 are left unread on purpose (below). No reading of V2.1 contradicts V4.
- **What an unread sentence no longer does.** It no longer sets the calculator either. "Atrial fibrillation (12/20/2026)" stays unread on purpose, so the diastolic grade is given unless the rhythm is also stated elsewhere, or ticked.
  Of the 3,400 sentences on such findings, 1,631 set the calculator with V2.0 and 1,509 with V2.1. 126 no longer do, 107 of them because of a date in brackets, and 4 newly do (a prosthesis beside an LVEF).
- **Left unread on purpose:** "Otherwise ..." before a finding; "Normal LA and LV systolic function" (is the LA's size meant?); "Dilated LV and RV with reduced function" (whose?); "RV dilated, EF preserved"; "Descending aorta mildly dilated";
  "No LVH, patent foramen ovale"; "RV size normal, moderate global hypokinesis" (which ventricle?); "At least moderate MR"; "Diastolic dysfunction, grade 2"; "Trivial MR, TR, PR"; "Mild MR, mild AR, no stenosis" (of which valve?);
  "Calcified mitral annulus with mild MR"; "Diagnosis: Severe AS" (the referral's, or the conclusion?).
- **V4 still has some of these**, to correct before it goes into the download: "No loculated pericardial effusion" read as none, "The LV apex is mildly dilated" as the size of the LV, two findings on one line of dots
  ("Mitral regurgitation ..... mild Mitral stenosis ..... none"), and "On LVH" (a slip for "No LVH") as LVH. It also still loses a finding whose words stand in the reason for the study, and reads "Severe AS (2021)"
  as this study's, ">mild MR" as mild and "Up to moderate MR" as moderate. And it reads what follows a label on the same line ("Reason for study: Dyspnea. Severe AS."). The other way round, it leaves
  "Underlying rhythm: atrial fibrillation" and "Devices: LVAD in situ" unread, so the diastolic grade would still be given.
- **V4 on the reading test page did not change with this**: 19,468 texts (made-up sentences, 3,000 of them put together from six, and the saved reports, compared by code only) give the same readings before and after.
- **Speed.** The extra rules take time: a saved report is read in 60 ms instead of 35 (the slowest in 0.6 s instead of 0.3), and 60 pages of text in 8 s instead of 3. The page reads the text once, when Check report is pressed.
- **Into the main Stoplight, the download**, with beta 2026-12-25a (Atul, Dec 25, 2026: "Yes, into the download").

## Dec 25, 2026 (later): a range keeps both of its ends

- Atul, in the grading rules review: "Moderate to severe" in the text "agrees with both of its ends". For a valve the range was already a value of its own. For a chamber, its function, a wall, the aorta and the RVSP the reader gave only
  the worse word, so "mildly to moderately dilated" could not agree with a mild measurement. It now gives the milder end as well (`lo`), and `validate()` in `calc/reporttext.js` keeps it.
- No word was added and no sentence is read differently: on the 20 saved reports and the scoring files (counts only) both readers give the same statements as before, a few of them now with the milder end.
  The tests compare both ends, also for findings joined at random (`tools/reader4/mix.test.mjs`).
- Not in the download yet: it goes with the grading rules that Atul decided on Dec 25, after he has seen every colour that changes.
