"""Build the EchoGuide Netlify site from the spreadsheet.
Usage (from the repo root): python3 -I src/build.py data/EchoGuide_References.xlsx .
"""
import json, re, sys, os, shutil, urllib.parse
import openpyxl

xlsx, outdir = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))

GUIDELINES = {
    "S0894-7317%2814%2900745-7": "ASE/EACVI 2015 · Chamber Quantification",
    "S0894-7317%2825%2900157-9": "ASE 2025 · Diastolic Function",
    "PIIS0894731725000379": "ASE 2025 · Right Heart",
    "S0894-7317%2814%2900859-1": "ASE/EACVI 2015 · Thoracic Aorta",
    "2017VavularRegurgitationGuideline": "ASE 2017 · Valvular Regurgitation",
    "2017ValveStenosisGuideline": "EACVI/ASE 2017 · Aortic Stenosis",
    "2009_Echo-Assessment-of-Valve-Stenosis": "EAE/ASE 2009 · Valve Stenosis",
    "PIIS0894731723005333": "ASE 2024 · Prosthetic Valves",
}
PROSTHETIC_URL = "https://www.asecho.org/wp-content/uploads/2024/01/PIIS0894731723005333.pdf"
# Nov 29, 2026 (beta review): the spreadsheet links the three native stenosis topics to the 2017 regurgitation guideline,
# which doesn't contain these tables. The AS table is Table 3 of the 2017 EACVI/ASE aortic stenosis focused update
# (J Am Soc Echocardiogr 2017;30:372-92); the MS and TS tables are from the 2009 EAE/ASE valve stenosis recommendations
# (J Am Soc Echocardiogr 2009;22:1-23).
LINK_FIX = {
    "aortic-stenosis": "https://www.asecho.org/wp-content/uploads/2017/04/2017ValveStenosisGuideline.pdf",
    "mitral-stenosis": "https://www.asecho.org/wp-content/uploads/2014/05/2009_Echo-Assessment-of-Valve-Stenosis.pdf",
    "tricuspid-stenosis": "https://www.asecho.org/wp-content/uploads/2014/05/2009_Echo-Assessment-of-Valve-Stenosis.pdf",
}
# Version shown on the About page, the Stoplight footer and in copied reading details. Change it with each deploy.
VERSION = "beta 2026-12-28a"
WHATS_NEW = [
    "Echo Stoplight: the built-in reader is version 4.1 on every page and in the download. It reads many more ways of wording a report, from the UK, Europe, the US, the Middle East, Asia, Africa and Australia, and still leaves a sentence unread when two findings in it could be mixed up. No threshold or grade changes, but the colour of a row can, because more of the text is read.",
    "Echo Stoplight, on the unlisted reading test page only: the built-in reader V4 is corrected (version 4.1). It has the corrections the download got on December 25, reads more sentences (\"LA diameter 42 mm, mildly dilated\"), leaves replaced and repaired valves unread for now, and is faster. No threshold or grade changes.",
    "Grading changes, in the calculator and in Echo Stoplight: the same measurements, or the same report, can read differently than before. The next lines list each change. These rules are EchoGuide's own and are labelled where they are used.",
    "Valves: one value in the severe range now reads \"Consider severe …\" also when nothing else was measured. An aortic valve area of 0.8 cm² alone reads \"Consider severe AS\"; before, it was not enough information to grade. One tricuspid finding alone, such as a mean gradient of 6 mmHg, reads \"Consider significant tricuspid stenosis\". With a normal value beside it there is no result, and both are named.",
    "Mitral stenosis is flagged and no longer graded. A valve area of 1.5 cm² or less, or a pressure half-time of 150 ms or more, reads \"Consider severe mitral stenosis\". Otherwise a mean gradient of 5 mmHg or more reads \"Consider mitral stenosis\". The columns of the 2009 table are still shown but no longer used, and the pulmonary artery pressure no longer counts.",
    "Right atrium size: the volume index, the area and the dimensions must give the same grade. When they differ, the size is not graded and each value is named. Before, the volume index decided alone.",
    "A replaced or repaired valve is not graded for now, neither as a native valve nor as a prosthetic one. Its values are only listed, and a high value gives no warning: read them yourself. Echo Stoplight finds such a valve in the report text (TAVR, valve replacement, valve repair, ring, clip) or by a value entered as prosthetic, and says so above the results, with \"Not the case\" to undo it. \"Aortic valve surgery\", Ross and Bentall are not recognised. A mitral valve that was replaced, repaired or clipped also switches the diastolic grade off. The calculator pop-up still looks up a single prosthetic value in its table.",
    "Values that cannot be right: each measurement that decides a result has a lowest and a highest believable value, far outside what is seen in patients. A value outside them (a peak velocity of 42 m/s, an LVEF of 0.55%) reads \"Not graded: check the measurement\" and is not used. A minus sign on a velocity is ignored: -4.2 m/s reads severe, where it had read as no stenosis. A small left ventricle or left atrium is graded normal down to its lowest believable value.",
    "RV systolic function: a 3D RVEF or free-wall strain that is worse than the grade is named in a yellow note. TAPSE, S′ and FAC still decide the grade.",
    "Echo Stoplight, Findings: an abnormal result without a grade is pointed out, when the report leaves it out and beside \"Normal echocardiogram\". It is red when it is abnormal either way (LAVI 41.6, between mild and moderate) and yellow when it may be normal (measurements that disagree, low-gradient aortic stenosis, regurgitation findings in different ranges). Before, many of these had no row, or a grey one.",
    "Echo Stoplight, Findings: green only for a grade that a measurement supports. When the measurements give no single grade, a grade in the text is green only if one of them gives it, and otherwise yellow or red. Expect more yellow rows than before.",
    "Echo Stoplight, Findings: a range in the report text agrees with both of its ends. \"Moderate to severe AS\" is green beside a moderate and beside a severe velocity; it had been red beside both.",
    "Aortic stenosis: a peak velocity that falls between two printed columns (2.51 to 2.59 or 2.91 to 2.99 m/s) is no longer left out of the grade. It is on the boundary of both columns (EchoGuide's own rule, as for chamber sizes): 2.95 m/s reads \"Mild to moderate AS (on the boundary)\" unless the mean gradient decides, and either grade in the report text agrees. Before, 2.95 m/s with a gradient of 18 mmHg read as no significant stenosis.",
    "Echo Stoplight, summary statements: a critical aortic or mitral stenosis is no longer followed by \"No significant valve disease detected.\"",
    "Echo Stoplight, summary statements: changing a measurement, Male or Female, or Contrast after you approve the text now clears the approval, as changing the text already did, and says so. Approve again and the statements are rebuilt with the new numbers. Before, they could keep an old number.",
    "Echo Stoplight, Findings: a wall between two printed ranges agrees with either grade in the report. When it is between normal and mild (a 10.5 mm septum in a man), it is no longer red when the report leaves it out.",
    "Echo Stoplight, Check again keeps your measurement edits on the same report when the measurements box has not changed. When another report is typed or pasted over it, the edits are not carried over, and a line says so. Undo brings back every printed value that EchoGuide's value had replaced.",
    "Echo Stoplight, typed measurements with certain words that change the meaning (\"Prior LVEF 40%\", \"RV EDV 3D 140\") are listed under Match to… instead of being read as the closest name.",
    "Echo Stoplight download: the built-in reader is corrected (version 2.1). It no longer gives a finding the grade, the \"no\" or the number of the finding beside it: \"Global hypokinesis, AR none\" had been read as normal LV systolic function, and \"LVEF 35% (normal 52-72%)\" as a normal LVEF. A sentence that can be read two ways is now left unread for you to check, so more sentences can be listed as not read. A reason for the study written on one line (\"Reason for study: Severe AS\") is no longer read as a finding, and a finding is no longer lost when the reason uses the same words. A wrong finding no longer stops the diastolic grade. No grading rule changed. The reading test page keeps version 4, unchanged.",
    "Echo Stoplight, on the unlisted reading test page only: version 4 of the built-in reader (V4). It reads many more ways of wording a report, from the UK, Europe, the US, the Middle East, Asia, Africa and Australia, and leaves a sentence for you to check where two findings in it could be mixed up. The Echo Stoplight download keeps version 2, unchanged.",
    "Echo Stoplight (and the reading test page): when the ESC/EACTS 2025 aortic stenosis flowchart stops because the report has no LVEF (low-flow, low-gradient side), Detailed analysis asks the step's own question, \"is the LVEF 50% or more?\". Use the report text (offered when the text says normal or hyperdynamic, moderately or severely reduced, or gives an LVEF number on one side of 50%), choose ≥50% or <50%, or type an LVEF. The answer is used for that step only, is marked \"Supplied by you\" with Undo, and is not a measurement: LV systolic function, the Simplified analysis, the colours and the summary statements don't use it. Taking the text's \"normal\" as 50% or more is EchoGuide's own convention.",
    "Simplified analysis, LV size: a measurement set aside as \"check the measurement\" (an LVIDd/BSA below 15 mm/m², an LVEDV/BSA below 20 mL/m²) is no longer what the row rests on: the next LV size measurement decides, so LVIDd still grades the row. The set-aside value is shown beside it with \"not used\". A value below the ASE normal range that EchoGuide calls normal now says so in the row (EchoGuide's own rule).",
    "Echo Stoplight, IntelliSpace bookmark, for copies that came in cut off. The bookmark reads only the report showing on screen: a report viewer kept off screen could be read before it, and its copy carried the page's style lines (\"margin-bottom: 0.9em;\") and no measurements. Its note now says how many measurement lines it copied, and says when the report is not showing on screen. What it reads is unchanged: the report text from the interpretation summary down to the signature, and the side-panel values; measurement tables printed above the summary are still not copied (select and copy such a report yourself). Drag the IntelliSpace bookmark in again once to get it (Set up). Echo Stoplight now says when a copy looks incomplete or came in with few measurements, and what to do.",
    "Echo Stoplight's built-in reader reads the signs \"<50%\" and \">50%\" beside an IVC collapse, and passes over a cut-off in brackets such as \"(<2.1 cm)\". \"Normal IVC size (<2.1 cm) and <50% collapse (RAP 8 mmHg)\" had been read in part as a normal RA pressure; it is now read whole as intermediate, 8 mmHg. Nothing is graded differently.",
    "Echo Stoplight, Bring in report: after a paste the Paste button stays green with \"Received\" until you press Check report (it went back after a moment before). Reset, or emptying both boxes, also puts it back.",
    "Echo Stoplight, Detailed analysis: the diastolic chart is laid out step by step in one block (Step 1, Step 2, Steps 1–2, the grading chart, the result), with each measurement's value, the chart's cut-off and what it counted as. It replaces the Step 1–2 sentence and the separate rows for LA pressure and the three variables. No grade or rule changed. On the reading test page and in the Echo Stoplight download.",
    "Echo Stoplight, Findings: the RV systolic function row now shows every measurement it rests on (TAPSE, RV S′ and FAC, as measured), not only the first one. Nothing is graded differently.",
    "The Echo Stoplight download opens on Bring in report as its own first step (tried first on the reading test page). A row of steps (Bring in report, Measurements, Findings, Summary statements) replaces the tabs and the folded side panel. The first step fills the page: Paste, Male or Female, Contrast, the de-identified tick and Check report in one row, and the measurements and the report text in two large boxes, so you can see what was pasted before you confirm it. The measurements show as a list of the values read, with Edit as text for the pasted lines. Step 1 takes you back to the report at any time. The tour follows the new steps.",
    "The physician test page (echoguide.ca/stoplight/physician/, the earlier layout kept while the Chrome extension was in use) is retired: its address now opens the Echo Stoplight download page.",
    "Echo Stoplight, on the unlisted reading test page only: bringing in the report is its own first step. A row of steps (Bring in report, Measurements, Findings, Summary statements) replaces the tabs; the first step fills the page with Paste, Male or Female, Contrast, the de-identified tick and Check report in one row and the measurements and report text in two large boxes, and the measurements show as a list of the values read, with Edit as text for the pasted lines. Going back to the first step shows the report again. The download and the other pages are unchanged.",
    "In the Echo Stoplight download, a reference card opened from Detailed analysis shows this study on it: each value beside its row with the printed range it is in marked, a value between two ranges marked across both, the criteria of a regurgitation flowchart marked met, not met or not available, the steps of the diastolic chart the study went through, and the calculator's result underneath. The card marks only what the calculator found; nothing is graded on it. A calculated value on the boundary of two ranges is no longer written out with all its decimals.",
    "Cerebrum's new mitral regurgitation fields are read: EROA (PISA), MR peak velocity and MR VTI. When no regurgitant volume is printed, EchoGuide calculates it as EROA × MR VTI and labels it. As for every regurgitation, the values are listed by their printed range and no overall grade is given. The PISA area and flow rate and the MR gradients are read and set aside, so they no longer go to the Match list.",
    "The Echo Stoplight download page explains what Echo Stoplight does, below the download: five steps from bringing in a report to summary statements, with pictures of a made-up sample report, and what you get (runs on your computer, no AI, shows its working, conventions labelled, other calculations, open source).",
    "A chamber measurement that falls between two printed ranges is no longer rounded into a grade (EchoGuide's own rule, labelled): on the LV and LA tables it reads \"On the boundary\" with both grades named (LAVI 41.6 mL/m² is on the boundary of mild and moderate). The Simplified row reads \"On the boundary – not graded\" unless a second measurement of the chamber gives one of the two grades; in Echo Stoplight either grade in the text agrees.",
    "Echo Stoplight: the Mark as reviewed button now reads Accept as written; it works the same. \"Normal echocardiogram\" and \"No significant valve disease\" are never green: measurements alone cannot confirm them, so they are grey unless a measurement contradicts them. When the measurements box changes after a check, the results say they are out of date, and pasting a whole new report over the old one clears the last results and the Male/Female and de-identified choices.",
    "Aortic stenosis (EchoGuide's own rules, labelled): the higher column of peak velocity and mean gradient decides, and one of them is enough (a peak velocity of 4.0 m/s or more, or a mean gradient of 40 mmHg or more, reads severe). When they are not severe and the AVA is 1 cm² or less, or the indexed AVA 0.6 cm²/m² or less, the result follows the ESC/EACTS 2025 flowchart's low-gradient side (stroke volume index 35 mL/m², then LVEF 50%).",
    "Regurgitation is described, never graded (EchoGuide's own rule): the flowcharts start with criteria seen on the images, so for aortic, mitral, tricuspid, pulmonic and prosthetic regurgitation the result says how many findings fall in the mild, moderate or severe range and lists them, with no overall grade. In Echo Stoplight a regurgitation grade in the text that differs from that range is yellow, never red.",
    "LV size compares the LV diastolic diameter as its BSA index (LVIDd/BSA) when BSA is known, the same as the RV basal diameter; the plain LVIDd is shown beside it with its own grade and decides only without a BSA (EchoGuide's own rule, labelled).",
    "Calculator consistency (EchoGuide's own rules, labelled): LV size needs LVEDV/BSA and LVIDd to give the same grade when both are measured, and RV size the same for the 3D volume index and the basal diameter; otherwise the size reads not graded, with both values shown. Valve flowchart criteria about chamber size use the same result as the Simplified analysis. The diastolic chart rounds PASP to a whole number like the RV table and leaves out a LAVI below 10 mL/m². Other red flags lists a typed RA pressure of 15 mmHg or more, and an abnormal TR velocity whenever no RVSP is graded.",
    "The Echo Stoplight download page explains updating step by step (download, replace the file in Documents › EchoGuide, reopen from the bookmark), with tips for a file saved as echo-stoplight (1).html and for moving from an older copy.",
    "Echo Stoplight updates keep your bookmark: every release has the single file echo-stoplight.html, and the download page at echoguide.ca/stoplight/ downloads the latest one. Keep it in one folder (for example Documents › EchoGuide) and save each new one over it. The zip has no folder inside, so it can be extracted over the same folder.",
    "Echo Stoplight: Change grade on Add statement too; Use this and Use my wording close the finding's row, and Use my wording marks it as reviewed; the Paste button turns green when a report is pasted; \"borderline\" chamber and aorta size agrees within 5% above the upper limit (EchoGuide's own band), other \"borderline\" findings read as mild; a sentence with a few unknown words is read in part and marked so.",
    "Echo Stoplight has a download page at echoguide.ca/stoplight/: a Download button for the latest release and four picture steps (download, unzip and open, bookmark it, set up the report bookmark), with how to get an email when a new release comes out. The main page's Echo Stoplight links go there; GitHub keeps the release notes and checksums.",
    "Echo Stoplight is now a download: one file you open in Chrome or Edge on your own computer, published with release notes and checksums at github.com/atulkj/echoguide-stoplight. The main page's Echo Stoplight links and echoguide.ca/stoplight/ go to its latest release.",
    "In the download, each \"ASE table\" button opens an EchoGuide reference card: the values the calculator grades with, typed from the published table or flowchart, with a link to the guideline. The website keeps the original ASE figures.",
    "Echo Stoplight no longer works with the Chrome extension: every Stoplight page brings a report in with the bookmark and the Paste button. The extension's parts (Pull from report, the extension card and setup, and its Help column) are gone from the pages and the code, and the privacy page no longer describes it.",
    "Echo Stoplight's built-in reader: a sentence that only gives measurements (peak and mean gradient pairs, a method in brackets) is no longer listed as unread, and \"borderline mild\" stenosis is read as mild.",
    "Echo Stoplight: Show sits beside Report brought in and opens the report panel on the left, where it is before a report is in (it replaces Show report contents, which opened it above the results).",
    "Echo Stoplight, Simplified analysis: normal diastolic function shows the septal and lateral e′ underneath for reference; LV wall thickness shows the septum and posterior wall with the LV mass index (LVMI) and relative wall thickness (RWT), each with its grade, in place of \"normal geometry\"; and a normal aorta says which part was measured: aortic root, ascending aorta, or both.",
    "Echo Stoplight's built-in reader reads more sentences: a contrast lead-in (After administration of contrast, …) is passed over, \"appear\" is read like \"appears\", \"there were\" and \"no evident\" are read, double or non-breaking spaces between words no longer stop a sentence being read, and two other findings in one sentence are quoted as one.",
    "Echo Stoplight: the review row (flagged items left, Previous, Next, Mark as reviewed, Approve text) sits under the tabs, and the reminder about unread sentences has a Check unread sentences button.",
    "Echo Stoplight's identifier check, after an outside security review: Remove now takes out a flagged label together with its value (Name: and the name, MRN: and the number); it also finds a record, patient ID, accession or health card number written without a colon, a date of birth spaced out from its label, a phone number written (416)555-0123, an address line, and names in capital letters after Patient or Reviewed by. Spell check is off in every box that holds report text, so the browser's online spell check never sees it. A second paste can't take a box past the size limit, and the page says so if the clipboard could not be cleared.",
    "Diastolic function follows the ASE 2025 exclusion list (Figure 3 legend): in atrial fibrillation, mitral stenosis of any degree, severe primary MR, moderate or severe mitral annular calcification, mitral repair, replacement or TEER, heart transplant, noncardiac pulmonary hypertension, pericardial constriction or an LV assist device, the general algorithm gives no grade or LA pressure estimate. In Echo Stoplight's Detailed analysis you can tick these conditions; the ones the report text states plainly, a mitral valve area in the moderate or severe column and prosthetic mitral valve measurements are ticked for you. Moderate MR no longer adds a note; severe MR adds one, since the measurements don't say whether it is primary.",
    "Calculator checks after an outside code review: an A velocity of 0 no longer counts as an E/A of 2 or more in the diastolic chart (E/A is left out and says why); an LVEF above 100% or at 0 is \"check the measurement\" instead of Hyperdynamic; a BSA of 0 or below indexes nothing; and in Echo Stoplight's typed measurements a second, different value of the same measurement is listed instead of dropped silently.",
    "Echo Stoplight: Reset is at the left end of the line above the results, and Findings lists the aorta above the valves.",
    "The line under results now reads: \"For informational purposes only: a cross-check against reference tables, not a diagnosis. It does not replace clinical judgement. EchoGuide can make mistakes: verify each result against the report and the measurements. You remain responsible for the report.\" A shorter form is on the footer, Help, the tours and the calculator. The terms of use say more exactly what Echo Stoplight works on and shows, and that it does not replace clinical judgement. Because the terms changed, you are asked to agree again.",
    "The terms of use, the About box and the privacy page now describe what EchoGuide is for in plain words: Echo Stoplight is a reference calculator and consistency check, each result can be verified against the table or flowchart it used, and the reporting physician remains responsible for the report. Use it with patient reports only as your institution permits. Because the terms changed, you are asked to agree again.",
    "Echo Stoplight: the Copy details to send feedback button is removed, so nothing copies the report text out of the page. The Chrome extension's code is now loaded only on the two test pages, not on Echo Stoplight itself.",
    "Echo Stoplight, Findings: pressures (RVSP, RA pressure) now have their own section, before the valves, and a section where nothing was compared with a measurement is folded to its title to cut clutter. Click the title to open it. An open row is more compact: Mark as reviewed and Remove statement sit at the top, with the proposed wording or Change grade beside Type your own.",
    "Echo Stoplight: something that might identify the patient now keeps Check report off until you remove it or mark it as not an identifier (one button clears the whole list); a date stops the check only beside a birth label. The check also finds dates written like 14-Mar-2024 and a name after Patient, reviewed by or discussed with. After Paste, the page empties the clipboard.",
    "Echo Stoplight has a new layout. After Check report the page opens on Measurements (Simplified or Detailed), then Findings: one row per finding, your report's words beside what the measurements say, with the report text alongside and a review bar at the bottom (Previous, Next flagged item, Mark as reviewed). Approve text then gives proposed summary statements you can rearrange and copy. The report is brought in with the bookmark and the Paste button. The grading and the built-in reader are unchanged; results are for informational purposes only. Take the tour, at the top, walks through it on a made-up sample report.",
    "New look: EchoGuide and Echo Stoplight now use Graphite, a neutral dark look, in place of the navy one. The sun or moon button in the header switches to Paper, a light look, and back; your choice is remembered in this browser. Nothing else changes: the same pages, tables and results.",
    "Echo Stoplight: a reading workspace is being tested on a separate, unlisted page. It lists the findings in a table, your report's words beside the measurements, with a review bar. Its text is larger and the page uses more of a wide monitor. With version 1.5 of the Chrome extension, Pull from report sits beside Paste there. It opens on Measurements (Simplified first), then Findings, then Summary statements, and Findings always lists the same core rows, starting with LV size, systolic function, diastolic function and wall thickness, even when the report text doesn't state one.",
    "Echo Stoplight: Change statement is on every item, including ones that agree with the measurements, and has a new Change grade list beside Use this. Pick a grade for the finding (for example moderately or severely dilated) and the wording follows it. A grade you choose that differs from the measurements is marked \"Graded by you\" in blue with the measurement still beside it; the measurements and the calculator's own grades never change.",
    "Echo Stoplight no longer reads a study quality section (\"Study quality\", \"Image quality\", \"Technical quality\", or a line starting \"Study quality:\"): its sentences are shown faint, aren't compared and aren't listed as unread.",
    "Echo Stoplight's built-in reader keeps a number written beside a finding, in brackets or after \"of\": \"Normal RVSP [34mmHg]\" is checked for both the grade and the number (RVSP, RA pressure, LVEF and the aorta); a bracket like \"[LVEF 60%]\" is read on its own, and quotation marks no longer stop a sentence being read.",
    "Calculator (main page and Echo Stoplight's Calculate other measurements): lengths are now in millimetres, like the rest of Echo Stoplight. Diameters, wall thicknesses, PISA radii and other lengths are typed and shown in mm (VTIs stay in cm); typing \"2.1 cm\" or \"21 mm\" both go in as 21 mm. Before, \"LVOT diameter 21 mm\" went into the box as 21 cm. The formulas still show the arithmetic in cm, with the conversion written under the result. Echo Stoplight's \"measurements edited\" line and copied details now give edited lengths in mm too.",
    "Echo Stoplight's built-in reader reads more template layouts: a \"--\" or bullet at the start of a line, plurals such as \"Normal atrial sizes\" (\"atrial\" alone means both atria), \"Tricuspid aortic valve\" and \"intra-atrial shunt\".",
    "Echo Stoplight: the box that opens when you click a sentence has a Remove statement button, which takes the sentence out of the text here (with Undo; your report does not change). After you change, remove or mark a flagged item as reviewed, a Next flagged item button takes you to the next one. The Edit report text button was removed for now: edit a sentence in its box.",
    "Echo Stoplight: the Simplified analysis line under a section heading now opens when you click the heading, one section at a time, with the left ventricle open first. Section headings are bolder, each on a band across the report text. A \"Reason for test\" (or indication, history) section is no longer brought in with a report: the check never used it, and it can contain identifiers.",
    "Echo Stoplight's built-in reader now reads \"is not dilated\", \"not enlarged\" and \"non-dilated\" as normal size (EchoGuide's own reading convention). When matching an unread sentence, no suggestion is offered if the sentence holds a \"not\", \"no longer\", \"probably\" or similar word the reader passed over: before, \"LV systolic function is not reduced\" was offered as Reduced.",
    "Echo Stoplight's built-in reader reads more ways of writing the same thing: a hyphen between words (\"Grade-I diastolic dysfunction\"), a grade repeated in brackets (\"Grade I (mild)\") and \"BSA-indexed\" or \"indexed to BSA\" before a size (the grade is still compared with EchoGuide's own, by absolute diameter and sex for the aorta).",
    "Echo Stoplight: under each heading of the report text (left ventricle, right ventricle, atria, valves, aorta) one line now gives the Simplified analysis for that structure, with the measurement in brackets and abnormal readings in bold, so you no longer flip between Simplified analysis and the Stoplight. These lines are not Stoplight colours. The report text takes the full width; Review flagged items opens the list of items in a window, and clicking a sentence still shows how it compares.",
    "Echo Stoplight checks calculated values against their own measurements: when a printed value such as LV mass, RWT, AVA, E/e′ or an indexed volume doesn’t match what the report’s measurements give (for example LVIDd was changed but LV mass wasn’t recalculated), a Measurement discrepancy box shows your value and EchoGuide’s, with Use EchoGuide’s value or Keep the report’s. Update the value in your reporting app too: EchoGuide never changes your report.",
    "Behind the scenes: the pages can also be packaged as standalone files that open without a web server (the terms-of-use agreement is then kept for the tab instead of in a cookie). The privacy page names the six side-panel boxes the IntelliSpace bookmark reads.",
    "Echo Stoplight: a very long paste (over 60,000 characters) is not brought in, so the page can't freeze; the privacy page now says what the bookmarks read; and a few lines say \"your reporting app\" instead of naming one.",
    "Behind-the-scenes cleanup, nothing you see changes: the code for the old AI analysis was removed, the site no longer uses Cloudflare Web Analytics, every image comes from echoguide.ca itself, and the pages' scripts are served as separate files.",
    "Echo Stoplight is set up with a bookmark: a new setup box, shown after the terms of use (and from Set up at the top), asks which reading software you use (Philips IntelliSpace or Cerebrum) and shows four picture steps: show the bookmarks bar, drag the bookmark to it, click it on your echo report, then press the new big Paste button here. The Chrome extension's Pull from report now works only on the physician test page.",
    "Echo Stoplight's built-in reader now reads study quality, contrast use and rhythm lines (sinus, bradycardia, extra beats) and lists them under No measurement to compare.",
    "Echo Stoplight: click any sentence of the report text to open a box with what the Stoplight says about it. Its Edit button lets you change the sentence (read or not read) and confirm: EchoGuide reads it again at once and the box shows the new colour. Edits stay in Echo Stoplight only; your report does not change and nothing is saved or sent.",
    "Echo Stoplight: \"Insufficient tricuspid regurgitation to determine pulmonary pressure\" (and similar wording) is yellow when the report has a TR velocity, and gives the RVSP: TR gradient (4V², or as printed) + RA pressure, with the numbers.",
    "Echo Stoplight, Simplified analysis: the LV size row shows both the LV volume index (LVEDV/BSA) and the LV diastolic diameter (LVIDd), each with its own grade; the volume index still decides the row. The valve row now names the lesions it actually assessed, for example \"No moderate or more aortic stenosis\", and says when regurgitation wasn't assessed (it is graded only when its own measurements, such as vena contracta, EROA or regurgitant volume, are entered). On the Stoplight, \"Reviewed by you\" is now a folder that starts closed, like Agrees and No measurement to compare. \"Indeterminate diastolic function\" in the report text is green when the measurements are insufficient to assess diastolic function. The aortic and mitral stenosis rows on the Stoplight list the measured values (peak velocity, mean gradient, AVA, indexed AVA, velocity ratio) instead of the parameter names in each column.",
    "Echo Stoplight: a physician view, with summary statements you can build and rearrange, is being tested separately.",
    "Calculator rules from Atul's review of the open questions (EchoGuide's own rules, labelled as such in the results): an LVEF above the normal range reads \"Hyperdynamic\" and counts as normal function. RV systolic function is decided by TAPSE, S′ and FAC: when they agree, that grade; all reduced but in different grades, \"Reduced RV function – not graded\"; one normal and one reduced, \"Not graded – measurements disagree\". The diastolic chart rounds LAVI to a whole number, as the LA table does. RA pressure is abnormal only at 15 mmHg or more (5 or less normal, between them intermediate). RVSP is also calculated from a printed TR peak gradient plus RA pressure. An RA volume index (area-length) of 39 is graded moderate. A mean gradient is never calculated: only the one measured on the echo or typed in is used.",
    "The echo calculator on this page is now the formula calculator from Echo Stoplight (AVA, PISA, LV mass, RVSP and about 40 more): open it with Calculator at the top. Grading a full set of measurements against the ASE tables and flowcharts now lives in Echo Stoplight, which is linked from this page.",
    "Calculator, diastolic function: \"Normal diastolic function\" is no longer reported when too few measurements were entered to say so. It is reported with a normal e′, or with a reduced e′ when at least one of the chart's Step 2 markers was measured and none is abnormal. Without e′ (unless two Step 2 markers are abnormal, which goes to the grading chart), or with a reduced e′ and nothing else, the result reads \"Insufficient measurements to assess\". This is EchoGuide's own rule for missing measurements; the ASE 2025 chart itself is applied as before.",
    "Echo Stoplight's built-in reader now knows more stock report wording (valve prostheses, shunts, pleural effusions, study quality, right atrial pressure, LV mass), from the St. Joseph's echo lab reading templates.",
    "Echo Stoplight: Edit measurements and Calculate other measurements are now two big buttons at the top of Detailed analysis, just above the measurements. Calculate other measurements also stays in the left panel, where it works before a report is checked.",
    "Calculator, from a full review of the calculators: in Simplified analysis, \"Valve disease (moderate or more)\" says \"None moderate or more\" only when every valve entered was graded below moderate. A valve that could not be graded (for example a single measurement) now reads \"Not graded: not enough information\" and names any measurement in a moderate or severe range. In the left ventricle and left atrium tables, a value is graded as the rounded number shown, so a LAVI of 48.4 (48) is moderate and an LVEF of 29.5% (30%) is moderate.",
    "Echo Stoplight ends at the Stoplight: it flags where the report text and the measurements differ (green, yellow, red), and you mark an item as reviewed or change the statement. There is no Approve step and Echo Stoplight no longer proposes summary statements. Your edits to the report text are listed under the Stoplight, each changed section in full with the edited sentences highlighted, to copy into your report. Matching unread sentences works as before.",
    "Echo Stoplight: sentences the built-in reader doesn't read are still listed under the report text, and can now be matched by you if you want: Match unread sentences opens a window. Where the reader can make a suggestion from words written in the sentence, one click confirms it; otherwise pick what the sentence describes and what it says from a list, keep it as a Finding with no measurement, or mark it Not a finding. The measurements are then compared with it as usual. Matches are for the report you're checking only: nothing is saved or sent.",
    "Echo Stoplight has a new built-in reader, rebuilt from published echo terminology and its maker's own template wording, with every word source recorded. It reads \"greater than 55%\" as a lower bound for the LVEF. The earlier reader is retired.",
    "Echo Stoplight: when the report text says the study was done in atrial fibrillation, the calculator is set to atrial fibrillation and says so (the diastolic grading chart is not applied).",
    "Echo Stoplight now runs entirely in your browser: no report text is sent anywhere. Sentences the built-in reader doesn't know yet are listed for you to check. Terms of use (version 5) and the Privacy page updated.",
    "Echo Stoplight: the result tabs mark where you are the same way everywhere (blue outline) and the next step with a dashed outline; the Change statement panel says plainly what each proposed wording does.",
    "Echo Stoplight: the hint under Check report follows the numbered steps and names only what is still missing (bring in a report, step 1; Male or Female and the de-identified tick, step 2).",
    "Echo Stoplight correction loop: on a red or yellow item, Change statement lets you pick a proposed wording (written by fixed code from the calculator's result, and only when the calculator has a definite grade) or type your own; the item is checked again at once and can be undone. Your edits to the report text shows each section you changed in full with the edited sentences highlighted, so you can make the same edits in your reporting app.",
    "Echo Stoplight's tour is now a guided first run: Start tour loads a made-up sample report and each step shows its real results (Simplified and Detailed analysis, then the Stoplight).",
    "The calculator's example buttons now calculate in one click (they set Male or Female and the de-identified tick, since the examples are made up). Echo Stoplight wording: \"built-in reader\" replaces \"phrase library\" and \"No measurement to compare\" replaces \"Nothing to compare\"; the terms of use are version 4 for that wording, so you are asked to agree once more.",
    "Echo Stoplight after Check report: the result tabs continue the numbered steps (4 Measurements, 5 Stoplight); the Stoplight tab lights up with its red and yellow counts; clearer buttons (Edit report text, Edit this sentence, Mark as reviewed); a reminder that edits here do not change your report; a shorter tour; the tabs fit on phones.",
    "Echo Stoplight is easier to start with: the left panel is three numbered steps (bring in the report, confirm, check) with the report boxes below; the Chrome extension is offered on the opening screen; Try a sample report checks a made-up study in one click; the header buttons are now Take the tour and Help and setup.",
    "Echo Stoplight flags in yellow a chamber size, aortic size or RVSP stated in the text with no correlating measurement (for example a template's \"normal ascending aorta\" on a study where it wasn't measured).",
    "EchoGuide now counts visits to the main page as well as Echo Stoplight, with active and returning browsers, still without cookies, visitor IDs or IP addresses (Privacy page updated).",
    "Echo Stoplight rows read \"Report text: … in section …\" and \"Measurements:\" with the grade and value in bold; more report sentences read without AI.",
    "Echo Stoplight's How it works links the Chrome extension, with a setup button beside the bookmarks.",
    "Echo Stoplight is faster: the measurements and the sentences the built-in reader reads appear at once.",
    "Echo Stoplight: lengths in millimetres with a space before the unit; extra calculations show their ASE grade and table; more export codes and report phrases read; Grade I/II/III (mild/moderate/severe) wording; stricter LV size and hypertrophy colours.",
    "Echo Stoplight: the RVSP check uses the report's own TR gradient, so it no longer flags most studies; prosthetic valve sentences are read by the built-in reader.",
    "Echo Stoplight: results open on Simplified analysis, then the Stoplight.",
    "Echo Stoplight: Pull from report brings the echo report straight in; Cerebrum reading-list and daysheet tabs are ignored, and several open echo reports are noted.",
    "Atrial fibrillation can be entered; the diastolic chart is then not applied.",
    "Typed measurements: ranges use the middle value, “<20” is flagged, septal and lateral E/e′ and e′ are told apart, height in feet and inches is read.",
    "Aortic, mitral and tricuspid stenosis now link to the stenosis guidelines they come from.",
    "On phones: results open in the Simplified view, the list of values is folded, and buttons are larger.",
]
# Figures drawn by EchoGuide in place of a third-party image (Nov 29): {topic id: {image number: {...}}}
OWN = {"lv-regional-wall-segments": {1: {"file": "lv-regional-wall-segments-1.png", "cap": "17-segment model",
        "credit": "Drawn by EchoGuide.ca from the AHA 17-segment nomenclature (Cerqueira et al., Circulation 2002;105:539–42).",
        "url": "https://doi.org/10.1161/hc0402.102975"}}}

CAPTIONS = {
    "ASE_LV_Size.png": "Reference ranges",
    "gr6_lrg.jpg|lv-size-and-function": "LV geometry",
    "segmentation-left-ventricle-17-segments-basal-mid-apixal-apex-echocardiography-1-1024x785.jpg": "17-segment model",
    "gr5_lrg.jpg|lv-regional-wall-segments": "Coronary territories",
    "Aortic Dimensions.png": "Aortic root dimensions",
    "Aorta BSA.jpg": "By age and BSA",
    "Aortic Height Index.jpg": "Aortic height index",
    "Aortic Regurgitation.jpg": "Algorithm",
    "Ai_Parameters.png": "Grading table",
    "Mitral Regurgitation.jpg": "Algorithm",
    "MR_Parameters.png": "Grading table",
    "Tricuspid Regurgitation.jpg": "Algorithm",
    "TR.png": "Grading table",
    "gr13_lrg.jpg|prosthetic-av-stenosis": "Jet velocity >3 m/s algorithm",
    "ASE Prosthetic AV.png": "Doppler parameters table",
    "ASE Prosthetic MR 2.png": "Findings in mechanical valves",
    "ASE Prosthetic MR.png": "Algorithm",
}

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def group_of(tags):
    if "Prosthetic" in tags: return "prosthetic"
    if "Valve" in tags: return "valve"
    return "chamber"

ws = openpyxl.load_workbook(xlsx)["Echo References"]
topics, downloads = [], []
for order, filt, name, link, imgs, _ in list(ws.iter_rows(values_only=True))[1:]:
    if not name: continue
    tags = [t.strip() for t in (filt or "").split(",") if t.strip() and t.strip() != "All"]
    tid = slug(name)
    link = LINK_FIX.get(tid, link)
    if not link and "Prosthetic" in tags:
        link = PROSTHETIC_URL
    label = next((v for k, v in GUIDELINES.items() if link and k in link), "ASE guideline")
    urls = [u.strip() for u in re.split(r",\s*(?=https?://)", imgs)]
    images = []
    for i, u in enumerate(urls, 1):
        raw = urllib.parse.unquote(u.rsplit("/", 1)[1])
        ext = os.path.splitext(raw)[1].lower() or ".png"
        local = f"images/{tid}-{i}{ext}"
        m = re.match(r"gr(\d+)_lrg", raw)
        cap = CAPTIONS.get(f"{raw}|{tid}") or CAPTIONS.get(raw) or (f"Guideline figure {m.group(1)}" if m else "")
        own = OWN.get(tid, {}).get(i)
        if own:
            images.append({"src": "images/" + own["file"], "thumb": f"images/thumbs/{tid}-{i}.jpg", "peek": f"images/peek/{tid}-{i}.jpg", "cap": own["cap"], "credit": own["credit"], "url": own["url"]})
            continue
        # Nov 29: every guideline figure names its source in the viewer; copyright stays with the publisher
        images.append({"src": local, "thumb": f"images/thumbs/{tid}-{i}.jpg", "peek": f"images/peek/{tid}-{i}.jpg", "cap": cap,
                       "credit": f"Source: {label}. Copyright remains with the publisher.", "url": link or ""})
        downloads.append(local)   # Dec 4, 2026: no fallback to the publisher's copy; the page loads only its own images
    topics.append({"id": tid, "name": name.replace(" And ", " and "), "group": group_of(tags),
                   "tags": [t.lower() for t in tags], "ref": label, "url": link or "", "images": images})

# Extra figures not in the spreadsheet (Atul, Nov 27): the ESC/EACTS 2025 AS flowchart, published open access under
# CC BY 4.0 (Praz et al., Eur Heart J 2025; doi:10.1093/eurheartj/ehaf194), shown with attribution.
EXTRA = {"aortic-stenosis": [{"file": "aortic-stenosis-2.png", "cap": "ESC/EACTS 2025 flowchart (CC BY 4.0)",
                              "credit": "Praz F et al. 2025 ESC/EACTS Guidelines for the management of valvular heart disease. Eur Heart J 2025. doi:10.1093/eurheartj/ehaf194. CC BY 4.0.",
                              "url": "https://doi.org/10.1093/eurheartj/ehaf194"}]}
for t in topics:
    for x in EXTRA.get(t["id"], []):
        n = os.path.splitext(x["file"])[0]
        t["images"].append({"src": "images/" + x["file"], "thumb": f"images/thumbs/{n}.jpg", "peek": f"images/peek/{n}.jpg", "cap": x["cap"], "credit": x["credit"], "url": x["url"]})

# fix display names
for t in topics:
    t["name"] = t["name"].replace("Size and Function", "Size & Function")

site = os.path.join(outdir, "site")
os.makedirs(site, exist_ok=True)
repo = os.path.dirname(here)
calc = os.path.join(repo, "calc")
rd = lambda n: open(os.path.join(calc, n)).read()
compact = lambda n: json.load(open(os.path.join(calc, n)))
sj = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")

# Scripts are served as separate files (Dec 4, 2026, for the code audit): each source file is copied unchanged to
# site/js/<its path in the repo> (calc/engine.js → /js/calc/engine.js), so every served script can be checked against its source,
# and the pages need no inline script (Content-Security-Policy script-src 'self'). The data the pages need is written to
# site/js/data/*.js. Each <script> tag carries ?h=<first 10 hex of the file's SHA-256> so a browser never mixes old and new files.
import hashlib
js_dir = os.path.join(site, "js")
if os.path.isdir(js_dir): shutil.rmtree(js_dir)
def serve(rel):
    src = os.path.join(repo, rel); data = open(src, "rb").read()
    dst = os.path.join(js_dir, rel); os.makedirs(os.path.dirname(dst), exist_ok=True); open(dst, "wb").write(data)
    return f'<script src="/js/{rel}?h={hashlib.sha256(data).hexdigest()[:10]}"></script>'
def serve_data(name, obj):
    data = ("// Written by src/build.py; do not edit.\nwindow.EchoData = " + sj(obj) + ";\n").encode()
    dst = os.path.join(js_dir, "data", name); os.makedirs(os.path.dirname(dst), exist_ok=True); open(dst, "wb").write(data)
    return f'<script src="/js/data/{name}?h={hashlib.sha256(data).hexdigest()[:10]}"></script>'
CALC_JS = ["calc/classify.js", "calc/valves.js", "calc/engine.js"]

tpl = open(os.path.join(here, "index.tpl.html")).read()
esc = lambda t: t.replace("&", "&amp;").replace("<", "&lt;")
srcs = []
for t in topics:
    if t["url"] and (t["ref"], t["url"]) not in srcs: srcs.append((t["ref"], t["url"]))
assert tpl.count("__SOURCES__") == 1 and tpl.count("__WHATSNEW__") == 1
html = tpl.replace("__SOURCES__", "".join(f'<li><a href="{u}" target="_blank" rel="noopener">{esc(r)}</a></li>' for r, u in srcs))
html = html.replace("__WHATSNEW__", "".join(f"<li>{esc(w)}</li>" for w in WHATS_NEW))
# main page scripts, in order: data, the figures viewer, terms, calculator engine, the calculator pop-up (Dec 3: Stoplight's
# "Calculate other measurements", src/ocpop.js), the tour, the visit counter, and the calculator button wiring
main_scripts = "\n".join([serve_data("main-data.js", {"topics": topics, "inputs": compact("inputs.json"), "ref": compact("reference.json")}),
    serve("src/main.js"), serve("src/terms.js")] + [serve(f) for f in CALC_JS] +
    [serve("calc/othercalcs.js"), serve("src/ocpop.js"), serve("src/tour.js"), serve("src/count.js"), serve("src/main-calc.js")])
LOOK_CSS = open(os.path.join(here, "look.css")).read()
LOOK_JS = serve("src/look.js")  # in the <head>: the page is drawn once, in the chosen look (Graphite or Paper; Atul, Dec 8, 2026)
for k, v in {"__CALC_CSS__": rd("ui.css"), "__SCRIPTS__": main_scripts, "__LOOK_CSS__": LOOK_CSS, "__LOOK_JS__": LOOK_JS,
             "__TOUR_HTML__": open(os.path.join(here, "tour.html")).read(), "__TOUR_CSS__": open(os.path.join(here, "tour.css")).read(),
             "__OCPOP_CSS__": open(os.path.join(here, "ocpop.css")).read()}.items():
    assert html.count(k) == 1, k
    html = html.replace(k, v)
assert "__VERSION__" in html
open(os.path.join(site, "index.html"), "w").write(html.replace("__VERSION__", VERSION))

# Echo Stoplight (Atul, Nov 24): echoguide.ca/stoplight/ (sonographer page) and echoguide.ca/stoplight/physician/
# (unlisted test page, the sandbox for new features since Dec 4, 2026). One template; the physician page also loads
# calc/summary-statements.js and src/stoplight-physician.js. In the template, <!--phys-->…<!--/phys--> and /*phys*/…/*/phys*/
# appear on the physician page only, <!--sono-->…<!--/sono--> on /stoplight/ only.
sample = {"meas": open(os.path.join(repo, "tests", "stoplight", "sample-meas.txt")).read().strip(),
          "text": open(os.path.join(repo, "tests", "stoplight", "sample-text.txt")).read().strip()}
bm = open(os.path.join(repo, "tools", "bookmarklet", "copy-for-echo-stoplight.bookmark.txt")).read().strip()
bmi = open(os.path.join(repo, "tools", "bookmarklet", "copy-for-echo-stoplight-iscv.bookmark.txt")).read().strip()
# the ASE reference images, so Stoplight can show a table in a pop-up instead of opening EchoGuide (Atul, Nov 26)
ase_images = sorted(f for f in os.listdir(os.path.join(site, "images")) if re.match(r"^[a-z0-9-]+-\d+\.(png|jpe?g|webp)$", f))
sl_data = serve_data("stoplight-data.js", {"inputs": compact("inputs.json"), "ref": compact("reference.json"), "sample": sample,
                                           "bookmark": bm, "bookmarkISCV": bmi, "images": ase_images})
def stoplight_scripts(ws, tour=True, intake=False, diasteps=False, efstep=False):
    files = CALC_JS + ["calc/summary.js", "calc/sanitize.js", "src/terms.js", "calc/structured.js", "calc/freetext.js",
             "calc/reporttext.js", "calc/treated-valves.js", "calc/reader2/guard.js", "calc/reader2/measures.js", "calc/reader4/lexicon.js", "calc/reader4/reader.js",
             "calc/othercalcs.js", "src/ocpop.js", "calc/stoplight.js", "calc/corrections.js", "calc/grade-choice.js", "calc/matching.js", "calc/recalc-check.js", "src/count.js"]
    files += ["calc/summary-statements.js", "src/stoplight-physician.js"]
    if intake: files += ["src/stoplight-intake.js"]  # before the workspace, which calls window.EchoSLIntake
    if diasteps: files += ["src/stoplight-diasteps.js"]  # the diastolic chart step by step (Dec 15, 2026): src/stoplight.js calls window.EchoSLDiaSteps when it is there
    if efstep: files += ["src/stoplight-efstep.js"]  # the ESC/EACTS AS flowchart's LVEF ≥50% / <50% step (Dec 16, 2026): src/stoplight.js calls window.EchoSLEfStep when it is there
    if ws: files += ["src/stoplight-workspace.js"]
    files += ["src/stoplight.js"] + (["src/stoplight-tour.js"] if tour else [])
    return "\n".join([sl_data] + [serve(f) for f in files])
# Since Dec 9, 2026 every Stoplight page has Approve and Summary statements (the template's phys parts; the old sono parts are
# dropped). The Chrome extension's parts were removed on Dec 11, 2026 (Atul); every page is the same template.
def for_page(html):
    html = re.sub(r"<!--sono-->.*?<!--/sono-->", "", html, flags=re.S)
    html = re.sub(r"<!--/?phys-->|/\*/?phys\*/", "", html)
    assert not re.search(r"<!--/?(phys|sono)-->|/\*/?phys\*/", html)
    return html
sl = open(os.path.join(here, "stoplight.tpl.html")).read()
for k, v in {"__LOOK_CSS__": LOOK_CSS, "__LOOK_JS__": LOOK_JS, "__CALC_CSS__": rd("ui.css"), "__TOUR_HTML__": open(os.path.join(here, "tour.html")).read(), "__TOUR_CSS__": open(os.path.join(here, "tour.css")).read(),
             "__OCPOP_CSS__": open(os.path.join(here, "ocpop.css")).read()}.items():
    assert sl.count(k) == 1, k
    sl = sl.replace(k, v)
assert sl.count("__SCRIPTS__") == 1 and "__VERSION__" in sl
# The audit release (tools/release/make_local.py) leaves out the physician and reading pages and the stats page: they are
# built only where src/stats.html is (the release leaves the private and unlisted pages out together).
HAS_STATS = os.path.exists(os.path.join(here, "stats.html"))
HAS_PHYS = HAS_STATS
WS_CSS = open(os.path.join(here, "stoplight-workspace.css")).read()
# the amber bar at the top of the two unlisted test pages
def testbar(html, name, what):
    a = '<body>'
    assert html.count(a) == 1, a
    return html.replace(a, a + '\n<div class="testbar" role="note"><div class="wrap"><b>%s</b><span>%s</span><a href="/stoplight/">Open Echo Stoplight</a></div></div>' % (name, what))
def with_ws(html, title=None, more=""):
    css = WS_CSS + more
    for a, b in ((("<title>Echo Stoplight (beta) — EchoGuide</title>", title),) if title else ()) + (("</style>\n</head>", css + "</style>\n</head>"),):
        assert html.count(a) == 1, a
        html = html.replace(a, b)
    return html
os.makedirs(os.path.join(site, "stoplight"), exist_ok=True)
# /stoplight/ (Atul, Dec 9, 2026): the reading workspace UI (src/stoplight-workspace.js and .css: Findings table, review bar,
# Approve text, Summary statements), bookmark Paste.
# Since Dec 15, 2026 (Atul: "deploy everywhere") it opens on "Bring in report" as its own first step (src/stoplight-intake.js
# and .css, first tried on the reading page), so the download made from this page has it too.
IN_CSS = open(os.path.join(here, "stoplight-intake.css")).read()
# Since Dec 16, 2026 (Atul: "Reading page and the download") Detailed analysis lays the diastolic chart out step by step
# (src/stoplight-diasteps.js and .css, display only), here and on the reading page.
DS_CSS = open(os.path.join(here, "stoplight-diasteps.css")).read()
# the AS flowchart's LVEF step (Dec 16, 2026), main Stoplight (and so the download) and the reading page
EF_CSS = open(os.path.join(here, "stoplight-efstep.css")).read()
open(os.path.join(site, "stoplight", "index.html"), "w").write(with_ws(for_page(sl).replace("__SCRIPTS__", stoplight_scripts(True, True, True, True, True)).replace("__VERSION__", VERSION), None, IN_CSS + DS_CSS + EF_CSS))
if HAS_PHYS:
  # /stoplight/physician/ (the earlier layout: tabs 4 Measurements, 5 Stoplight, 6 Summary statements) is retired (Atul,
  # Dec 15, 2026: "we no long have chrome extension so we can deprecate the physician page"): it is no longer built, and
  # netlify.toml sends its address to /stoplight/. To build it again: for_page(sl) with stoplight_scripts(False) and the
  # testbar, as in commit e22d576 (project files ui-versions/HANDOVER.md).
  # /stoplight/reading/ (unlisted): the page for experimental features and drastic UI changes (Atul, Dec 9, 2026). No tour.
  # Today it is the /stoplight/ page without the tour. Both have the built-in reader V4 (calc/reader4/).
  os.makedirs(os.path.join(site, "stoplight", "reading"), exist_ok=True)
  open(os.path.join(site, "stoplight", "reading", "index.html"), "w").write(
      with_ws(testbar(for_page(sl), "READING WORKSPACE · TESTING", "A test page for new layouts and features. Unlisted.").replace("__SCRIPTS__", stoplight_scripts(True, False, True, True, True)).replace("__VERSION__", VERSION), "<title>Echo Stoplight, reading workspace (test) — EchoGuide</title>",
              IN_CSS + DS_CSS + EF_CSS))
# Get Echo Stoplight (Atul, Dec 12, 2026: "an intermediate step between the main site and the GitHub"): the download page,
# built into site/stoplight/get/ and shown at /stoplight/ by netlify.toml (a rewrite: site/stoplight/index.html is still
# written above because the release generators read it, but nobody is served it). Its Download button is
# releases/latest/download/echo-stoplight.html (every release attaches the page on its own under that name, Atul, Dec 12),
# so a new release needs no site deploy.
gp = open(os.path.join(here, "stoplight-get.html")).read()
for k, v in {"__LOOK_CSS__": LOOK_CSS, "__LOOK_JS__": LOOK_JS, "__VERSION__": VERSION}.items():
    assert gp.count(k) == 1, k
    gp = gp.replace(k, v)
os.makedirs(os.path.join(site, "stoplight", "get"), exist_ok=True)
open(os.path.join(site, "stoplight", "get", "index.html"), "w").write(gp)
# The explainer's pictures (Atul, Dec 15, 2026: "What Echo Stoplight does" below the download): screenshots of the download with the
# made-up sample report, served from /stoplight/get/img/.
gimg = os.path.join(site, "stoplight", "get", "img")
if os.path.isdir(gimg): shutil.rmtree(gimg)
shutil.copytree(os.path.join(here, "stoplight-get"), gimg)
# Conventions and known limits (Atul, Dec 13, 2026: "it can be at echoguide.ca/limitations but dont link it anywhere yet"):
# site/limitations/, noindex and linked from no page until Atul says so. The entries are src/limitations.json (id, kind,
# area, title, text, src); they are written into the page here, so it reads the same with src/limitations.js (search and
# filter buttons) off. An entry's id is its link (/limitations/#C13): never renumber a published entry.
lm = json.load(open(os.path.join(here, "limitations.json")))
lm_ids = [e["id"] for e in lm["entries"]]
assert len(lm_ids) == len(set(lm_ids)) and all(e["kind"] in lm["kinds"] and e["area"] in lm["areas"] for e in lm["entries"])
lm_esc = lambda t: t.replace("&", "&amp;").replace("<", "&lt;").replace('"', "&quot;")
lm_cards = "\n".join(
    '<article class="e k-%s" id="%s" data-kind="%s" data-area="%s"><div class="top"><a class="id" href="#%s">%s</a><span class="tag k">%s</span><span class="tag a">%s</span></div><h3>%s</h3><p>%s</p>%s</article>'
    % (e["kind"], e["id"], e["kind"], lm_esc(e["area"]), e["id"], e["id"], lm_esc(lm["kinds"][e["kind"]]), lm_esc(e["area"]), lm_esc(e["title"]), lm_esc(e["text"]),
       '<p class="s">Source: %s</p>' % lm_esc(e["src"]) if e["src"] else "") for e in lm["entries"])
lm_n = lambda key, val: sum(1 for e in lm["entries"] if e[key] == val)
lm_chips = ('<button type="button" data-all aria-pressed="true">All<i>%d</i></button>' % len(lm["entries"])
    + "".join('<button type="button" data-kind="%s" aria-pressed="false">%s<i>%d</i></button>' % (k, lm_esc(v), lm_n("kind", k)) for k, v in lm["kinds"].items())
    + '<span class="sep"></span>'
    + "".join('<button type="button" data-area="%s" aria-pressed="false">%s<i>%d</i></button>' % (lm_esc(a), lm_esc(a), lm_n("area", a)) for a in lm["areas"] if lm_n("area", a)))
lp = open(os.path.join(here, "limitations.html")).read()
for k, v in {"__LOOK_CSS__": LOOK_CSS, "__LOOK_JS__": LOOK_JS, "__COUNT__": str(len(lm["entries"])), "__CHIPS__": lm_chips, "__ENTRIES__": lm_cards, "__SCRIPT__": serve("src/limitations.js")}.items():
    assert lp.count(k) == 1, k
    lp = lp.replace(k, v)
assert lp.count("__VERSION__") == 2
os.makedirs(os.path.join(site, "limitations"), exist_ok=True)
open(os.path.join(site, "limitations", "index.html"), "w").write(lp.replace("__VERSION__", VERSION))
# privacy policy for the Stoplight and main pages
os.makedirs(os.path.join(site, "stoplight", "privacy"), exist_ok=True)
pv = open(os.path.join(here, "stoplight-privacy.html")).read()
assert pv.count("__LOOK_CSS__") == 1 and pv.count("__LOOK_JS__") == 1
open(os.path.join(site, "stoplight", "privacy", "index.html"), "w").write(pv.replace("__LOOK_CSS__", LOOK_CSS).replace("__LOOK_JS__", LOOK_JS))
# EchoGuide's own visit counts (Atul, Nov 29; both pages since Dec 1): private page echoguide.ca/stats/, needs STATS_KEY
# (netlify/functions/stats.mjs). The old address /stoplight/stats/ forwards there (netlify.toml).
if HAS_STATS:
    st = open(os.path.join(here, "stats.html")).read()
    assert st.count("__COUNT_JS__") == 1
    os.makedirs(os.path.join(site, "stats"), exist_ok=True)
    open(os.path.join(site, "stats", "index.html"), "w").write(st.replace("__COUNT_JS__", open(os.path.join(here, "count.js")).read()))
if os.path.exists(os.path.join(site, "stoplight", "stats", "index.html")): os.remove(os.path.join(site, "stoplight", "stats", "index.html"))
os.makedirs(os.path.join(site, "images"), exist_ok=True)

# _headers (Nov 29, 2026, beta review; Dec 4, 2026: scripts in files). Netlify applies every rule whose path matches; when two
# rules set the same header, the later, more specific rule's value is the one sent (checked on the live site, Dec 5, 2026:
# /stoplight/ gets one Content-Security-Policy, its own). So the stricter rules must stay BELOW the baseline (/*). The baseline
# still allows inline scripts for the small private stats page; the main page and Echo Stoplight run only EchoGuide's own script
# files (script-src 'self', no inline script). No page loads anything from another site or can send anything to one
# (connect-src 'self'). After a deploy, check with: curl -sI https://echoguide.ca/ | grep -i content-security
CSP_BASE = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
CSP_STRICT = CSP_BASE.replace("script-src 'self' 'unsafe-inline'", "script-src 'self'")
open(os.path.join(site, "_headers"), "w").write(
    "/images/*\n  Cache-Control: public, max-age=31536000, immutable\n"
    "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n"
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()\n"
    f"  Content-Security-Policy: {CSP_BASE}\n"
    f"/\n  Content-Security-Policy: {CSP_STRICT}\n"
    f"/index.html\n  Content-Security-Policy: {CSP_STRICT}\n"
    f"/stoplight/*\n  Content-Security-Policy: {CSP_STRICT}\n  Cache-Control: no-store\n"
    f"/limitations/*\n  Content-Security-Policy: {CSP_STRICT}\n  X-Robots-Tag: noindex\n"
    "/stats/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex, nofollow\n")

print(len(topics), "topics,", len(downloads), "images")
