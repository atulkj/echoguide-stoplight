/* EchoGuide calculator: reader for structured echo report exports (Atul, Nov 19, 2026).
   Atul's lab exports measurements as blocks:
       LVEDV (Simp., Biplane) - 1651      label - code
       162                                value (missing when the field is blank)
           (ml)                           unit
       76.78                              optional unlabelled number (the value indexed to BSA): ignored
   or, in Atul's other export layout (Nov 23), the unit on the label line and blank lines between:
       LVEDV (Simp., Biplane) - 1651 (ml)
       137
       73.26
   Known codes are read here with no AI, the same way every time. Each code must also match its expected label, so a
   different system that reuses a code number is never misread. Unknown codes with a value are left as text for the typed-measurement reader (calc/freetext.js).
   parse(text) never grades anything; values still go through the shared unit check (EchoSanitize) before use. */
(function (root) {
  'use strict';
  // code: [id, label pattern, options]. id '' = deliberately not used, with the reason in `why`.
  //   p: priority when several codes give the same id (lower wins; equal → first in the report)
  //   needs: use only if EchoGuide can't calculate it from these ids in the same export ('BSA' = bsa, or height + weight).
  //   Atul (Nov 23): a value the report prints is used as printed (it's what the user sees in their software), so `needs`
  //   is now kept only where the export's value comes from a different, less preferred method (AVA by peak velocity).
  const W = {
    calc: 'calculated by EchoGuide from the other values',
    stress: 'stress-test data, not used by the calculator',
    nocalc: 'not in the calculator yet',
    single1: 'single-plane volume; only a biplane volume is used (without one, LV size uses LVIDd)',
    disks: 'area-length; the method-of-disks volume is used',
    ahi: "the export doesn't say which level; EchoGuide calculates it for the root and ascending aorta",
    vti: 'AVA by peak velocity; EchoGuide calculates AVA by VTI (the preferred continuity method) from this export',
    single: 'single-plane; the biplane value is used',
    notused: 'not used by the calculator',
    pisa: 'part of the PISA calculation; EchoGuide uses the EROA as printed (and regurgitant volume = EROA × MR VTI)'
  };
  const C = {
    // body and rhythm
    2010: ['height', /height/i],
    2011: ['weight', /weight/i],
    2001: ['bsa', /\bBSA\b/i],
    2207: ['rv_s', /RV TDI/i], // Nov 30: RV tissue Doppler S′ (cm/s)
    2003: ['hr', /^HR\b/i],
    1510: ['hr', /HR\s*Resting/i, { p: 2 }],
    2012: ['', /systolic blood pressure/i, { why: 'nocalc' }],
    2013: ['', /diastolic blood pressure/i, { why: 'nocalc' }],
    2184: ['', /^BP\b/i, { why: 'nocalc' }],
    2015: ['', /rhythm/i, { why: 'notused' }],
    // stress test
    1534: ['', /MPHR/i, { why: 'stress' }],
    1535: ['', /duration/i, { why: 'stress' }],
    1536: ['', /workload/i, { why: 'stress' }],
    3648: ['', /RPP/i, { why: 'stress' }],
    1538: ['', /MPHR/i, { why: 'stress' }],
    1509: ['', /BP\s*Resting/i, { why: 'stress' }],
    1511: ['', /SaO2/i, { why: 'stress' }],
    1517: ['', /Max\s*HR/i, { why: 'stress' }],
    1516: ['', /Max\s*BP/i, { why: 'stress' }],
    1518: ['', /workload/i, { why: 'stress' }],
    1519: ['', /SaO2/i, { why: 'stress' }],
    1520: ['', /Peak.*RVSP/i, { why: 'stress' }],
    1521: ['', /Peak.*E\/E/i, { why: 'stress' }],
    1522: ['', /Exercise\s*EF/i, { why: 'stress' }],
    3604: ['', /EF\s*Stress/i, { why: 'stress' }],
    3605: ['', /EF\s*Stress/i, { why: 'stress' }],
    1512: ['rvsp', /RVSP\s*Resting/i, { p: 2 }],
    1514: ['lvef', /LVEF\s*Resting/i, { p: 3 }],
    3606: ['lvef', /EF\s*Rest/i, { p: 4 }],
    3607: ['lvef', /EF\s*Rest/i, { p: 4 }],
    3630: ['lvedv', /EDV\s*rest/i, { p: 4 }],
    3632: ['lvesv', /ESV\s*rest/i, { p: 4 }], // resting volumes in a stress export (Atul, Nov 24)
    // LV
    1613: ['lvidd', /LVIDd/i],
    1627: ['lvidd', /LVIDd/i, { p: 2 }],
    1615: ['lvids', /LVIDs/i],
    1629: ['lvids', /LVIDs/i, { p: 2 }],
    1612: ['ivsd', /IVSd/i],
    1626: ['ivsd', /IVSd/i, { p: 2 }],
    1614: ['lvpwd', /PWd/i],
    1582: ['lvmass_lin', /LV mass/i],
    1583: ['lvmass_lin_i', /LV mass index/i],
    1727: ['rwt', /RWT/i],
    // Atul (Nov 24): a single-plane LV volume (1649) is never used; without a biplane volume, LV size falls back to LVIDd
    1646: ['lvef', /EF\s*\(Simp/i],
    1570: ['lvef', /EF\s*\(estimated/i, { p: 3 }],
    1647: ['lvef', /EF\s*2ch/i, { p: 5 }],
    1651: ['lvedv', /LVEDV/i],
    1649: ['', /LVEDV\s*2ch/i, { why: 'single1' }],
    1654: ['lvesv', /LVESV/i],
    1655: ['', /SV\s*2ch/i, { why: 'notused' }],
    1664: ['', /Diastolic Area/i, { why: 'notused' }],
    1666: ['', /Systolic Area/i, { why: 'notused' }],
    1711: ['', /major axis/i, { why: 'notused' }],
    1715: ['', /MOD Diam/i, { why: 'notused' }],
    1716: ['', /MOD Diam/i, { why: 'notused' }],
    1717: ['', /major axis/i, { why: 'notused' }],
    1721: ['', /Stroke Index/i, { why: 'notused' }],
    1723: ['', /Stroke Index/i, { why: 'notused' }],
    1814: ['', /Strain/i, { why: 'nocalc' }],
    3649: ['', /GLS/i, { why: 'nocalc' }],
    // LVOT and flow
    1603: ['lvot_d', /^LVOT$/i],
    1605: ['lvot_vti', /LVOT VTI/i],
    1606: ['lvot_vmax', /LVOT Peak Velocity/i],
    1593: ['', /LVOT Mean Velocity/i, { why: 'notused' }],
    1585: ['', /LVOT Peak Gradient/i, { why: 'notused' }],
    1725: ['', /Mean Gradient/i, { why: 'notused' }],
    // stroke volume: EchoGuide calculates it from LVOT diameter and VTI; a machine value isn't an input (Atul's 6th report: SV 55.7 with LVOT VTI blank)
    1579: ['sv', /SV\s*\(LVOT/i],
    1580: ['svi', /Stroke Index/i],
    1618: ['sv', /Stroke Volume/i, { p: 2 }],
    // LA, RA
    2297: ['lavi', /LAVI/i],
    2332: ['lav', /LA Volume/i],
    2292: ['', /LA diameter/i, { why: 'nocalc' }],
    3741: ['ra_major', /RALs/i],
    3742: ['ra_area', /RAAs/i],
    2586: ['ra_area', /Right Atrium Systolic Area/i, { p: 2 }],
    3744: ['rav', /RAESV MOD/i],
    2566: ['rav', /RA Volume/i, { p: 2 }],
    2567: ['ravi_disks', /RAVI/i],
    // RV
    // RVSP: EchoGuide calculates it from TR velocity + RA pressure; the machine's value is used only when it can't (Nov 19 report 2:
    // machine RVSP 19 = its TR gradient 16 + RAP 3, but 4 × 2.23² = 19.9, so EchoGuide's own 22.9 is the consistent one)
    2194: ['rvsp', /RVSP/i],
    2208: ['tapse', /TAPSE/i],
    // added from Atul's second report (Nov 19)
    4240: ['lars', /LA Reservoir/i],
    2563: ['rap', /RA pressure/i],
    1066: ['ivrt', /IVRT/i],
    1218: ['trv', /TR peak Velocity/i],
    1219: ['tr_pg', /TR peak gradient/i],
    9: ['', /PV A-Wave Duration/i, { why: 'nocalc' }],
    // added from Atul's 4th report (Nov 20). RVIDD = RV end-diastolic diameter, read as the basal diameter unless the label says otherwise (Atul, Nov 20);
    // "RV base" wins if both are given; RVIDD(M-mode) is a different view, so it's set aside.
    4298: ['rv_gls', /RVGLS/i],
    4299: ['rv_fws', /RVFWS/i],
    1216: ['tr_pg', /TV PG/i, { p: 2 }],
    2196: ['rv_basal', /^RVIDD$/i, { p: 2 }],
    2201: ['', /RVIDD/i, { why: 'nocalc' }],
    2221: ['rv_basal', /RV base/i],
    2225: ['rv_mid', /RV mid/i],
    // mitral inflow and tissue Doppler
    966: ['mv_e', /E Velocity/i],
    971: ['mv_a', /A Velocity/i],
    1003: ['mv_a', /A-Wave Peak Velocity/i, { p: 2 }],
    970: ['e_sept', /e' sep|e` sep|e′ sep/i],
    969: ['e_lat', /e' lat|e` lat|e′ lat/i],
    977: ['ee_sept', /E\/e.? sep/i],
    976: ['ee_lat', /E\/e.? lat/i],
    3642: ['ee_avg', /E\/e.? avg/i],
    1007: ['ee_avg', /Ratio of Mitral Valve E to E/i, { p: 2 }],
    972: ['mv_ea', /E\/A/i],
    987: ['', /Deceleration Time/i, { why: 'nocalc' }],
    1000: ['', /Deceleration Time/i, { why: 'nocalc' }],
    991: ['', /A-Wave Duration/i, { why: 'nocalc' }],
    // mitral regurgitation, quantitative (Cerebrum added these in Dec 2026; Atul pasted the titles, Dec 15).
    // EROA, MR peak velocity and MR VTI are read; regurgitant volume is EchoGuide's EROA × MR VTI when the report prints none.
    1035: ['mr_eroa', /ERO.*PISA/i],
    1032: ['mr_vmax', /Peak Velocity.*Regurgitant/i],
    1034: ['mr_vti', /MR VTI/i],
    1068: ['', /Flow Area.*Isovelocity/i, { why: 'pisa' }],
    1036: ['', /Volume Flow.*Isovelocity/i, { why: 'pisa' }],
    1030: ['', /Peak Gradient.*Regurgitant/i, { why: 'notused' }],
    1031: ['', /Mean Gradient.*Regurgitant/i, { why: 'notused' }],
    1033: ['', /Mean Velocity.*Regurgitant/i, { why: 'notused' }],
    // aortic valve
    737: ['av_vmax', /Peak AV Velocity/i],
    735: ['', /Mean Velocity/i, { why: 'notused' }],
    724: ['av_pg', /Peak Gradient/i],
    739: ['av_meangrad', /Mean Gradient/i],
    736: ['av_vti', /AV VTI/i],
    745: ['av_meangrad', /Mean Gradient/i, { p: 2 }], // Nov 30 report: the AV mean gradient under a second code
    771: ['ava', /AVA.*VTI/i],
    770: ['ava', /AVA.*peak/i, { p: 2, needs: ['lvot_d', 'lvot_vti', 'av_vti'], why: 'vti' }],
    811: ['av_vr', /V1\/V2/i],
    // pulmonary valve and veins
    1376: ['', /PV Vmax/i, { why: 'nocalc' }],
    1392: ['', /PV PGmax/i, { why: 'nocalc' }],
    4: ['', /S1-wave/i, { why: 'nocalc' }],
    6: ['', /PV peak Velocity\(D\)/i, { why: 'nocalc' }],
    13: ['', /PV peak Velocity\(D\)/i, { why: 'nocalc' }],
    14: ['', /PV peak V\(S\)/i, { why: 'nocalc' }],
    7: ['pv_sd', /S\/D/i],
    8: ['', /Atrial Reversal/i, { why: 'nocalc' }],
    // aorta
    57: ['ao_sinus', /Aortic Root/i],
    54: ['ao_asc', /Asc\.? Aorta/i],
    4238: ['', /AHI/i, { why: 'ahi' }],
    // added from Atul's 5th report (Nov 23; unit on the label line)
    56: ['', /Aortic Arch/i, { why: 'nocalc' }],
    1223: ['trv', /TV Peak Velocity/i, { p: 2 }],
    744: ['ava', /^AVA$/i, { p: 3 }],
    968: ['mv_pht', /^PHT$/i],
    958: ['mva', /MVArea by PHT/i],
    3743: ['', /RAESV A-L/i, { why: 'disks' }],
    2873: ['rv_s', /RV S'|RV S′/i],
    986: ['', /Deceleration Slope/i, { why: 'notused' }],
    1586: ['fs', /^FS\b/i]
  };

  /* ---------- Philips IntelliSpace Cardiovascular (ISCV) report paste (Atul, Nov 26) ----------
     Measurements are "Label: value unit" lines, often with the printed normal range inside the label:
       LVIDd (F 3.8-5.2: M 4.2-5.8):  6.13 cm        EF(MOD-bp):  45.63 %        TR max vel:  255.2 cm/sec
     Known labels are read with no AI; the range in brackets is ignored; units go through the shared unit check.
     Atul's answers (Nov 26): RVDd = RV basal diameter; RA ESV Index (A4C) = single-plane RA volume index (method of
     disks range); AVA(V,D) = continuity by peak velocity; E/e' = average E/e'; LA dimension set aside; RAP systole = RAP. */
  const I = {
    // normalised label (lower case, no range, single spaces): [id, options]
    lvidd: ['lvidd'],
    lvids: ['lvids'],
    ivsd: ['ivsd'],
    lvpwd: ['lvpwd'],
    'ef(mod-bp)': ['lvef'],
    'edv(mod-bp)': ['lvedv'],
    'esv(mod-bp)': ['lvesv'],
    'ef(mod-sp4)': ['lvef', { p: 5 }],
    'ef(mod-sp2)': ['lvef', { p: 6 }],
    'edv(mod-sp4)': ['', { why: 'single1' }],
    'esv(mod-sp4)': ['', { why: 'single1' }],
    'edv(mod-sp2)': ['', { why: 'single1' }],
    'esv(mod-sp2)': ['', { why: 'single1' }],
    'mv e max vel': ['mv_e'],
    'mv a max vel': ['mv_a'],
    'mv e/a': ['mv_ea'],
    "med peak e' vel": ['e_sept'],
    "lat peak e' vel": ['e_lat'],
    "e/e'": ['ee_avg'],
    "e/med e'": ['ee_sept'],
    "e/lat e'": ['ee_lat'],
    'tr max vel': ['trv'],
    'tr max pg': ['tr_pg'],
    'rap systole': ['rap'],
    'rvsp(tr)': ['rvsp'],
    'lav(mod-bp)': ['lav'],
    'lav(mod-bp) indexed': ['lavi'],
    'la dimension': ['', { why: 'nocalc' }],
    // seen in Atul's six IntelliSpace reports (Nov 26)
    'lav(mod-sp2)': ['', { why: 'single' }],
    'lav(mod-sp4)': ['', { why: 'single' }],
    'lv mass(c)d': ['lvmass_lin'],
    'lv mass(c)di': ['lvmass_lin_i'],
    'lv edvi': ['lvedv_i'],
    rwt: ['rwt'],
    svi: ['svi'],
    'sv(lvot)': ['sv'],
    'ao v2 mean': ['', { why: 'notused' }],
    rvdd: ['rv_basal'],
    tapse: ['tapse'],
    'rv s vel': ['rv_s'],
    'ra a4cs': ['ra_area'],
    rav: ['rav'],
    'ra esv index (a4c)': ['ravi_disks'],
    'lvot diam': ['lvot_d'],
    'ao root diam': ['ao_sinus'],
    'asc aorta diam': ['ao_asc'],
    'ao v2 max': ['av_vmax'],
    'ao max pg': ['av_pg'],
    'ao mean pg': ['av_meangrad'],
    'ao v2 vti': ['av_vti'],
    'lv v1 max': ['lvot_vmax'],
    'lv v1 vti': ['lvot_vti'],
    'lv v1 max pg': ['', { why: 'notused' }],
    'ava(v,d)': ['ava', { p: 2, method: 'As in the report: continuity equation (peak velocity)' }],
    'ava(i,d)': ['ava', { p: 1, method: 'As in the report: continuity equation (VTI)' }],
    dvi: ['av_vr'],
    'mv dec time': ['', { why: 'notused' }],
    'mv pht': ['mv_pht'],
    // stress test lines at the top of a stress report
    // side-panel values added by the IntelliSpace bookmark (Atul, Nov 26)
    height: ['height'],
    weight: ['weight'],
    bsa: ['bsa'],
    hr: ['hr'],
    'blood pressure': ['', { why: 'nocalc' }],
    'target hr': ['', { why: 'stress' }],
    'maximum predicted hr': ['', { why: 'stress' }],
    '% maximum predicted hr': ['', { why: 'stress' }],
    'total stress duration': ['', { why: 'stress' }],
    'maximum stress hr': ['', { why: 'stress' }],
    mets: ['', { why: 'stress' }]
  };
  const IUNIT = {
    'cm/sec': 'cm/s',
    'm/sec': 'm/s',
    ml: 'mL',
    'ml/m²': 'mL/m²',
    'ml/m2': 'mL/m²',
    sec: 's',
    m2: 'm²',
    grams: 'g',
    'grams/m²': 'g/m²',
    'grams/m2': 'g/m²'
  };
  const ILINE = /^\s*(.{1,90}?)\s*:\s*(\d{2,3}\/\d{2,3}|\d{1,2}:\d{2}|-?\d+(?:[.,]\d+)?)\s*([^\d\s:][^\n]*)?$/;
  const inorm = l =>
    l
      .replace(/\s*\(\s*[FM]\b[^)]*\)/gi, '')
      .replace(/[’′`]/g, "'")
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  function iscvLine(line) {
    const m = clean(line)
      .replace(/\s*\(\s*[FM]\b[^)]*\)/gi, '')
      .match(ILINE);
    if (!m) return null;
    const label = m[1].trim(),
      key = inorm(label);
    if (!/[a-z]/i.test(label) || label.length > 60) return null;
    let unit = (m[3] || '').replace(/\*|\(mm:ss\)/g, '').trim();
    unit = IUNIT[unit.toLowerCase()] || unit;
    return { label, key, raw: m[2], unit };
  }
  const SIGN =
    /^\s*(reading|interpreting|referring|ordering|attending) physician\b|^\s*(electronically signed|signed by|dictated by|transcribed by)\b/i;
  const shortLabel = x =>
    x.label.length <= 40 && !/\.\s/.test(x.label) && !!x.unit && !/\.$/.test(x.unit) && !/\b(is|are|was|of|the)\b/i.test(x.label);
  // is this an ISCV paste? at least two lines with a known ISCV label
  const isISCV = lines =>
    lines.filter(l => {
      const x = iscvLine(l);
      return x && I[x.key];
    }).length >= 2;
  function parseISCV(lines) {
    const blocks = [],
      keep = [];
    lines.forEach((l, i) => {
      const x = iscvLine(l);
      if (!x) {
        keep.push(l);
        return;
      }
      const e = I[x.key],
        b = { label: x.label, code: 'ISCV ' + x.label, raw: x.raw, unit: x.unit, line: i, iscv: true };
      if (!e && !shortLabel(x)) {
        keep.push(l);
        return;
      } // a sentence of the narrative, not a measurement
      if (!e) {
        b.status = 'unknown';
        blocks.push(b);
        return;
      }
      const [id, o = {}] = e;
      if (!id) {
        b.status = 'ignored';
        b.why = W[o.why] || W.notused;
        blocks.push(b);
        return;
      }
      if (/[:\/]/.test(x.raw)) {
        b.status = 'ignored';
        b.why = W.notused;
        blocks.push(b);
        return;
      }
      Object.assign(b, { id, p: o.p || 1, value: Number(x.raw.replace(',', '.')), status: 'candidate' });
      if (o.method) METHOD[b.code] = o.method;
      blocks.push(b);
    });
    const best = {};
    for (const b of blocks.filter(b => b.status === 'candidate')) if (!best[b.id] || b.p < best[b.id].p) best[b.id] = b;
    for (const b of blocks.filter(b => b.status === 'candidate')) {
      if (best[b.id] === b) b.status = 'used';
      else {
        b.status = 'ignored';
        b.why = 'another value for the same measurement was used';
        b.id = undefined;
      }
    }
    const unknown = blocks.filter(b => b.status === 'unknown');
    // only unknown measurement lines (and a question, if any) are left over; the report's narrative is for Echo Stoplight
    const question = keep.filter(l => /\?/.test(l));
    const remainder = unknown
      .map(b => `${b.label} ${b.raw}${b.unit ? ' ' + b.unit : ''}`)
      .concat(question)
      .join('\n');
    return {
      blocks,
      used: blocks.filter(b => b.status === 'used'),
      unknown,
      remainder,
      structured: true,
      iscv: true,
      narrative: keep.join('\n').trim()
    };
  }
  // A line of the reporting page's style sheet: one or more declarations ("margin-bottom: 0.9em;"), the opening or closing
  // line of a rule (".sec {", "}") or a whole rule on one line. A copy holds them only when it was taken from a page that
  // was not showing on screen (an IntelliSpace bookmark set up before Dec 16, 2026 read such a page); they are never a
  // measurement or report text. A declaration must start with a style property, so "comment: see below;" is not one,
  // and a one-line rule must hold declarations, so a sentence ending in "{see note}" is not one either.
  const CSSPROP =
    /^(?:-(?:webkit|moz|ms|o)-)?(?:margin|padding|font|color|background|border|width|height|min|max|line|text|display|float|position|top|left|right|bottom|overflow|white|vertical|list|letter|word|page|table|box|outline|opacity|visibility|z|clear|cursor|content|direction|flex|grid|align|justify|transform|transition|animation|size|break|print|tab|counter|quotes|filter|object|orphans|widows|zoom|gap|row|column|order|appearance|pointer|unicode|hyphens|caption|empty|user|writing|resize|scroll|inset|mso)(?:-[a-z]+)*$/;
  const styleLine = l => {
    const t = l.trim();
    if (/^[^{};]*\{$/.test(t) || t === '}' || /^[^{}]*\{\s*(?:[a-z-]+\s*:[^;{}]*;?\s*)*\}$/.test(t)) return true;
    const d = t.match(/^(?:[a-z-]+\s*:\s*[^;{}]+;\s*)+$/) ? t.split(';').filter(x => x.trim()) : null;
    return !!d && d.every(x => CSSPROP.test(x.split(':')[0].trim()));
  };
  // the lines the IntelliSpace bookmark writes from the side panel
  const SIDE = /^\s*(?:height|weight|bsa|hr|heart rate|bp|blood pressure)\s*:/i;
  // split an ISCV paste: measurement lines (and the plain headings among them) vs the report's narrative text.
  // Also returned (Atul, Dec 16, 2026: "its cutting off and not bringing in measurements sometimes"): `style`, how many
  // style-sheet lines were left out, and `count`, how many measurement lines came in beyond the side-panel values, so
  // the page can say when a copy looks incomplete.
  function splitISCV(text) {
    // fields side by side are tab-separated; the report's date and time on a line of its own is left out (Atul, Nov 26)
    const all = clean(text)
      .split(/\r?\n|\t/)
      .filter(l => !/^\s*\d{1,2}[-\s][A-Za-z]{3}[-\s]\d{4}(?:,?\s*\d{1,2}:\d{2}(?:\s*[AP]M)?)?\s*$/i.test(l));
    const lines = all.filter(l => !styleLine(l));
    if (!isISCV(lines)) return null;
    const meas = [],
      txt = [];
    // a measurement line: a known label, or a short label (not a sentence) with a number and a unit
    const isMeas = l => {
      const x = iscvLine(l);
      return !!x && (!!I[x.key] || shortLabel(x));
    };
    const heading = l => /^\s*[A-Z][A-Z0-9 \/&()-]*\s*$/.test(l) && !/:\s*$/.test(l);
    const nextReal = i => {
      for (let k = i + 1; k < lines.length; k++) if (lines[k].trim()) return lines[k];
      return '';
    };
    let signed = false;
    lines.forEach((l, i) => {
      // the signature block ("Reading Physician" and the name under it) is never copied (Atul, Nov 26)
      if (signed || SIGN.test(l)) {
        signed = true;
        if (isMeas(l)) meas.push(l.trim());
        return;
      }
      if (isMeas(l)) {
        meas.push(l.trim());
        return;
      }
      if (heading(l) && isMeas(nextReal(i))) {
        meas.push(l.trim());
        return;
      } // "LEFT VENTRICLE" heading of the measurement table
      txt.push(l);
    });
    return {
      measurements: meas.join('\n').trim(),
      text: txt
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim(),
      style: all.length - lines.length,
      count: meas.filter(l => isMeas(l) && !SIDE.test(l)).length
    };
  }

  const LABEL = /^(.*\S)\s+-\s+(\d{1,5})(?:\s*\(([^)]*)\))?\s*$/; // "LVEDV (Simp., Biplane) - 1651", optionally "… - 1651 (ml)"
  const VALUE = /^\s*(-?\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)?|\d{1,2}:\d{2})\s*$/; // 162 · 0.87 · 144/90 · 11:01
  const UNIT = /^\s*\(([^)]*)\)\s*$/; // "    (ml)"
  const BARE = /^\s*-?\d+(?:[.,]\d+)?\s*$/;

  const clean = t =>
    String(t || '')
      .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
      .replace(/[\u00a0\u2007\u202f]/g, ' ');
  function parse(text) {
    const lines = clean(text).split(/\r?\n/);
    if (!lines.some(l => LABEL.test(l)) && isISCV(lines)) return parseISCV(clean(text).split(/\r?\n|\t/)); // fields side by side are tab-separated   // Philips IntelliSpace paste (Atul, Nov 26)
    const blocks = [],
      keep = [];
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(LABEL);
      if (!m) {
        keep.push(lines[i]);
        continue;
      }
      const b = {
        label: m[1].trim(),
        code: Number(m[2]),
        raw: null,
        unit: m[3] !== undefined ? m[3].trim() : '',
        line: i,
        inline: m[3] !== undefined
      };
      const skip = k => {
        while (k < lines.length && !lines[k].trim()) k++;
        return k;
      };
      let j = skip(i + 1);
      if (j < lines.length && VALUE.test(lines[j]) && !LABEL.test(lines[j])) {
        b.raw = lines[j].trim();
        j++;
      }
      if (m[3] === undefined && j < lines.length && UNIT.test(lines[j])) {
        b.unit = lines[j].match(UNIT)[1].trim();
        j++;
      }
      // the machine's unlabelled index number (e.g. 76.78 after LVEDV 162 ml): only right after a value (+ unit), blank lines allowed
      if (b.raw !== null) {
        const k = skip(j);
        if (k < lines.length && BARE.test(lines[k]) && !LABEL.test(lines[k])) {
          b.index = lines[k].trim();
          j = k + 1;
        }
      }
      i = j - 1;
      blocks.push(b);
    }
    // decide each block
    const have = new Set();
    for (const b of blocks) {
      const e = C[b.code];
      if (b.raw === null) {
        b.status = 'blank';
        if (!b.inline && (!e || !e[1].test(b.label))) b.text = true;
        continue;
      }
      if (!e || !e[1].test(b.label)) {
        b.status = 'unknown';
        continue;
      }
      const [id, , o = {}] = e;
      if (!id) {
        b.status = 'ignored';
        b.why = W[o.why] || W.notused;
        continue;
      }
      b.id = id;
      b.p = o.p || 1;
      b.needs = o.needs || null;
      b.status = 'candidate';
      if (!/[\/:]/.test(b.raw)) {
        b.value = Number(b.raw.replace(',', '.'));
        have.add(id);
      } else {
        b.status = 'ignored';
        b.why = W.notused;
      }
    }
    const bsa = have.has('bsa') || (have.has('height') && have.has('weight'));
    const rapOK = have.has('rap') || (have.has('ivc') && have.has('ivc_collapse'));
    const cands = blocks.filter(b => b.status === 'candidate');
    for (const b of cands) {
      const ok = n => (n === 'BSA' ? bsa : n === 'RAP' ? rapOK : have.has(n));
      // needs: [ids] (all needed), or [[ids], [ids]] (any one set is enough)
      if (b.needs && (Array.isArray(b.needs[0]) ? b.needs.some(g => g.every(ok)) : b.needs.every(ok))) {
        b.status = 'ignored';
        b.why = W[(e => e && e[2] && e[2].why)(C[b.code])] || W.calc;
        b.id = undefined;
      }
    }
    const best = {};
    for (const b of cands.filter(b => b.status === 'candidate')) if (!best[b.id] || b.p < best[b.id].p) best[b.id] = b;
    for (const b of cands.filter(b => b.status === 'candidate')) {
      if (best[b.id] === b) b.status = 'used';
      else {
        b.status = 'ignored';
        b.why = b.p >= 5 ? W.single : 'another value for the same measurement was used';
        b.id = undefined;
      }
    }
    // leftover text for the typed-measurement reader: everything that isn't a recognised block, plus unknown blocks as "label value unit"
    const unknown = blocks.filter(b => b.status === 'unknown');
    // a "label - number" line that isn't a known export code (e.g. typed "LVEF - 55") stays as text for the typed-measurement reader
    for (const b of blocks.filter(b => b.text)) keep.push(lines[b.line]);
    const remainder = keep.concat(unknown.map(b => `${b.label} ${b.raw}${b.unit ? ' ' + b.unit : ''}`)).join('\n');
    return {
      blocks,
      used: blocks.filter(b => b.status === 'used'),
      unknown,
      remainder,
      // three or more export entries, or (Atul, Nov 26) a short paste whose every entry is a known code with its label and a value
      structured:
        blocks.length >= 3 ||
        (blocks.length > 0 && blocks.every(b => b.raw !== null && b.status !== 'unknown' && C[b.code] && C[b.code][1].test(b.label)))
    };
  }

  // Does the leftover text need the typed-measurement reader? Only if it has a labelled number or reads like a question.
  function needsReader(t) {
    return numbers(t).length > 0 || /\?|\b(calculate|what|grade|assess|is the|how)\b/i.test(t);
  }

  /* Numbers in free text that look like measurements: not part of a word (2D, A4C, Data3), not dates or times,
     not list numbering. Returns [{ n, label, raw }] with the words before the number as its label. */
  function numbers(t) {
    const out = [];
    for (let line of clean(t).split(/\r?\n/)) {
      const lm = line.match(LABEL),
        e = lm && C[Number(lm[2])];
      if ((e && e[1].test(lm[1].trim())) || (lm && lm[3] !== undefined)) continue;
      {
        const x = iscvLine(line);
        if (x && I[x.key]) continue;
      } // a known IntelliSpace measurement line   // an export code line ("HR - 2003 (bpm)"), known or not   // a known export code with its own label ("HR - 2003 (bpm)"), not a measurement
      if (
        /\d{1,4}[\/-]\d{1,2}[\/-]\d{2,4}/.test(line) &&
        !/[a-z]{3,}\s*[:=]?\s*\d/i.test(line.replace(/\d{1,4}[\/-]\d{1,2}[\/-]\d{2,4}/g, ''))
      )
        continue;
      const re =
        /(^|[^A-Za-z0-9.\/:'′`])(-?\d+(?:[.,]\d+)?)(?![\d.,]*[\/:]\d)(?:\s*(mm\s*hg|mmhg|cm\/s|m\/s|ml\/m2|ml\/m²|cm2|cm²|ml|mm|cm|ms|%|g\/m2|g|kg|bpm|m2))?(?![A-Za-z0-9])/gi;
      let m;
      while ((m = re.exec(line))) {
        const before = line.slice(0, m.index + m[1].length);
        if (/\d{1,2}:$/.test(before) || (/^\s*\d+[.)]\s/.test(line.slice(m.index)) && !before.trim())) continue;
        const label = before
          .replace(/[:=]\s*$/, '')
          .trim()
          .split(/[,;]|\.\s/)
          .pop()
          .trim()
          .slice(-40);
        if (!label || !/[A-Za-z]/.test(label)) continue;
        out.push({ n: Number(m[2].replace(',', '.')), raw: m[2] + (m[3] ? ' ' + m[3] : ''), label });
      }
    }
    return out;
  }

  // how an export value was obtained, shown beside it in the detailed view (Atul, Nov 23: AVA)
  const METHOD = {
    771: 'As in the report: continuity equation (VTI)',
    770: 'As in the report: continuity equation (peak velocity)',
    744: "As in the report (the export doesn't say which continuity method)"
  };
  const methods = used => Object.fromEntries(used.filter(b => METHOD[b.code]).map(b => [b.id, METHOD[b.code]]));
  /* BSA back-calculated from the report's own indexed values (Atul, Nov 26): when a paste has no BSA, height or weight
     (IntelliSpace keeps them in a side panel) but prints a value and its BSA index, BSA = value ÷ index. Used only when every
     pair agrees within 0.03 m²; values: { id: number } after the unit check. Returns { bsa, how } or null (with why). */
  const PAIRS = [
    ['lav', 'lavi', 'LA volume', 'LAVI'],
    ['rav', 'ravi_disks', 'RA volume', 'RAVI'],
    ['lvedv', 'lvedv_i', 'LVEDV', 'LVEDV index'],
    ['lvesv', 'lvesv_i', 'LVESV', 'LVESV index'],
    ['lvmass_lin', 'lvmass_lin_i', 'LV mass', 'LV mass index'],
    ['sv', 'svi', 'stroke volume', 'SVi'],
    ['rv_3d_edv', 'rv_3d_edv_i', 'RV 3D EDV', 'its index'],
    ['lvidd', 'lvidd_i', 'LVIDd', 'LVIDd index'],
    ['rv_basal', 'rv_basal_i', 'RV basal diameter', 'its index']
  ];
  function bsaFromIndices(V) {
    if (V.bsa || (V.height && V.weight)) return null;
    const got = PAIRS.filter(([a, b]) => V[a] > 0 && V[b] > 0).map(([a, b, na, nb]) => ({
      bsa: V[a] / V[b],
      how: `${na} ${V[a]} ÷ ${nb} ${V[b]} = ${(V[a] / V[b]).toFixed(3)}`
    }));
    if (!got.length) return null;
    const lo = Math.min(...got.map(g => g.bsa)),
      hi = Math.max(...got.map(g => g.bsa));
    if (hi - lo > 0.03 || lo < 0.8 || hi > 3.2)
      return {
        bsa: null,
        why: "The report's indexed values give different BSAs (" + got.map(g => g.how).join('; ') + '), so none was used.'
      };
    const bsa = Math.round((got.reduce((t, g) => t + g.bsa, 0) / got.length) * 100) / 100;
    return { bsa, how: `Back-calculated from the report's indexed values: ${got.map(g => g.how).join('; ')}` };
  }

  const api = { parse, needsReader, numbers, methods, splitISCV, bsaFromIndices, CODES: C, WHY: W, METHOD, ISCV: I };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EchoStructured = api;
})(typeof window !== 'undefined' ? window : this);
