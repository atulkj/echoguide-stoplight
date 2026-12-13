ECHO STOPLIGHT beta 2026-12-13e
==========================

Echo Stoplight checks an echo report against its own measurements, on your own computer. Made by Dr. Atul Jaidka.

HOW TO OPEN IT
1. Keep echo-stoplight.html in one folder, for example Documents\EchoGuide, and open it in Chrome or Edge
   (double-click it, or drag it onto an open browser window).
2. Agree to the terms of use.
3. Press "Try a sample report", or set up the bookmark (the page shows you how) and bring in your own report
   with Paste.

Nothing is installed. The page cannot send anything to, or load anything from, any address: everything is read,
graded and compared inside your browser, and nothing is stored except a few settings (which reading software you
use, the look, whether you've seen the setup steps). See privacy.html.

INTENDED USE
Echo Stoplight is a reference calculator and consistency check for health professionals trained in
echocardiography. It works only on the measurements and report text you enter. It grades the measurements against
published reference tables and flowcharts, mainly those of the American Society of Echocardiography, and a small
number of EchoGuide's own conventions, each labelled where it is used. It then flags where the report text differs
from those grades. Each result shows the measurements used, what was left out or could not be graded, and the table
or flowchart applied, so you can review the basis yourself and rely on your own judgement. It does not acquire or
analyze images or signals, and does not recommend tests or treatment. A grade is the published criteria applied to
the numbers entered, not a diagnosis. It supports your review and does not replace your clinical judgement. The
reporting physician remains responsible for the report and for all clinical decisions.

EchoGuide is in beta testing, has not been reviewed or licensed by Health Canada or any other regulator, and can
make mistakes. Use it with patient reports only as your institution permits, and never enter patient identifiers.
Made in Ontario, Canada.

REFERENCE CARDS
The "ASE table" buttons open EchoGuide reference cards: the values the calculator grades with, typed from the
published tables and flowcharts, with a link to each guideline. A card is a typed copy, not the published figure.
The original ASE figures are on https://echoguide.ca/.

CHECK YOUR COPY
SHA256SUMS.txt lists the SHA-256 of every file in this folder.
  macOS, Linux:  sha256sum -c SHA256SUMS.txt
  Windows:       certutil -hashfile echo-stoplight.html SHA256
Compare with the release page: https://github.com/atulkj/echoguide-stoplight/releases

UPDATES
This copy does not update itself and never checks for updates. New versions, with notes on what changed, are at
https://github.com/atulkj/echoguide-stoplight/releases and https://echoguide.ca/stoplight/
To update, download the new echo-stoplight.html and save it over this one (same name, same folder), so your
bookmark keeps working. The zip has no folder inside: extract it into this folder and replace the files.

FILES
  echo-stoplight.html   Echo Stoplight
  privacy.html          What the page reads, keeps and sends
  TERMS.txt             Terms of use
  CHANGELOG.md          What changed in this version
  LICENSE               Apache License 2.0
  NOTICE                Credits and sources
  SHA256SUMS.txt        Checksums

FEEDBACK
echoguide.feedback@gmail.com. Please never send patient information.
