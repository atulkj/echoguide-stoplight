/* Hand-judged sentences for calc/treated-valves.js. Every sentence is made up. Each says which valve counts as replaced (r) or
   repaired (p); an empty string means none. "[AORTIC VALVE] …" puts the sentence under that heading. */
const T = require('./treated-valves.js'), RT = require('./reporttext.js');
let n = 0, fail = 0;
const code = { aortic: 'a', mitral: 'm', tricuspid: 't', pulmonic: 'p' };
const said = text => Object.entries(T.find(text, RT)).map(([v, x]) => `${code[v]}${x.how === 'replaced' ? 'R' : 'p'}`).sort().join(' ');
const is = (text, want) => {
  n++;
  const got = said(text.replace(/^(\[[^\]]+\])\s+/, '$1\n'));
  if (got !== want) { fail++; console.log(`FAIL ${JSON.stringify(text)}: got "${got}", want "${want}"`); }
};

// ---- Atul's own list (Dec 25, 2026)
is('Status post TAVR.', 'aR');
is('Status post TAVI.', 'aR');
is('S/p TAVR.', 'aR');
is('Status post aortic valve replacement.', 'aR');
is('Status post mitral valve replacement.', 'mR');
is('Status post tricuspid valve replacement.', 'tR');
is('Status post pulmonary valve replacement.', 'pR');
is('Status post valve-in-valve TAVR.', 'aR');
is('Aortic valve-in-valve is well seated.', 'aR');
is('Bioprosthetic aortic valve.', 'aR');
is('Mechanical mitral valve.', 'mR');
is('Prosthetic tricuspid valve.', 'tR');
is('Status post mitral valve repair.', 'mp');
is('Status post mitral annuloplasty ring.', 'mp');
is('Status post mitral TEER with clips in place.', 'mp');
is('Status post transcatheter edge-to-edge repair of the mitral valve.', 'mp');
is('Status post MitraClip.', 'mp');
is('Status post tricuspid TEER.', 'tp');
is('Evaluated for TAVR.', '');

// ---- a valve that is seen
is('Normally functioning bioprosthetic aortic valve.', 'aR');
is('Well-seated bioprosthetic aortic valve with a mean gradient of 12 mmHg.', 'aR');
is('There is a mechanical prosthesis in the mitral position.', 'mR');
is('A 23 mm stented bovine pericardial bioprosthesis is seen in the aortic position.', 'aR');
is('Bioprosthetic aortic and mitral valves.', 'aR mR');
is('Mechanical aortic valve prosthesis.', 'aR');
is('Mechanical bileaflet mitral valve.', 'mR');
is('Tissue aortic valve, well seated.', 'aR');
is('Transcatheter aortic valve is well positioned.', 'aR');
is('The aortic valve is bioprosthetic.', 'aR');
is('The aortic valve is a mechanical prosthesis.', 'aR');
is('The mitral valve has been repaired.', 'mp');
is('The aortic valve has been replaced with a bioprosthesis.', 'aR');
is('Replaced aortic valve.', 'aR');
is('The previously repaired mitral valve has mild regurgitation.', 'mp');
is('Aortic homograft with normal function.', 'aR');
is('Mild prosthetic mitral regurgitation.', 'mR');
is('Bioprosthetic mitral and native aortic valve.', 'mR');

// ---- operations
is('Prior mitral valve repair.', 'mp');
is('History of mitral valve repair.', 'mp');
is('Post AVR.', 'aR');
is('Post-TAVR study.', 'aR');
is('S/p AVR and MVR.', 'aR mR');
is('Status post CABG and AVR.', 'aR');
is('S/p AVR and mitral valve repair.', 'aR mp');
is('Status post aortic and mitral valve replacements with tricuspid annuloplasty.', 'aR mR tp');
is('Status post mechanical AVR in 2015.', 'aR');
is('TAVR (2021), well seated.', 'aR');
is('Aortic valve: TAVR.', 'aR');
is('Mitral valve: s/p repair with ring.', 'mp');
is('Repair of the mitral valve in 2018.', 'mp');
is('Two clips on the anterior mitral leaflet.', 'mp');
is('Aortic root and valve replacement.', 'aR');
is('Status post aortic valve and root replacement.', 'aR');
is('Mitral valve replacement.', 'mR');
is('TMVR valve-in-ring.', 'mR');
is('Status post T-TEER.', 'tp');
is('Status post MVr with ring.', 'mp');
is('Status post TAVR; evaluated for a paravalvular leak.', 'aR');
is('Status post TAVR, evaluated for a paravalvular leak.', 'aR');
is('TAVR in place, follow-up in one year is recommended.', 'aR');
is('Failed mitral valve repair with severe regurgitation.', 'mp');

// ---- under a heading
is('[AORTIC VALVE] Well-seated bioprosthesis.', 'aR');
is('[MITRAL VALVE] Status post repair with a ring.', 'mp');
is('[MITRAL VALVE] Two clips are well seated.', 'mp');
is('[Mitral valve] Annuloplasty ring in place.', 'mp');
is('[TRICUSPID VALVE] Status post TEER.', 'tp');
is('[AORTIC VALVE] Mechanical valve with normal gradients.', 'aR');
is('[AORTIC VALVE] No significant stenosis of the prosthetic valve.', 'aR');
is('[AORTIC VALVE] No paravalvular leak around the bioprosthesis.', 'aR');
is('[AORTIC VALVE] Mild mitral regurgitation, prosthetic valve well seated.', 'aR');
is('[AORTIC VALVE] 26 mm Sapien 3, well seated.', 'aR');
is('[CONCLUSION] Status post TAVR.', 'aR');
is('[MITRAL AND TRICUSPID VALVES] Annuloplasty ring in place.', '');
is('[CONCLUSION] Prosthetic valve is well seated.', ''); // which valve is not said

// ---- planned, asked about, declined
is('Candidate for MitraClip.', '');
is('Being considered for aortic valve replacement.', '');
is('Severe AS, referred for TAVR.', '');
is('TAVR is planned.', '');
is('TAVR evaluation.', '');
is('Pre-TAVR study.', '');
is('Prior to TAVR.', '');
is('Aortic valve replacement is recommended.', '');
is('Aortic valve replacement should be considered.', '');
is('May benefit from mitral valve repair.', '');
is('Suitable anatomy for edge-to-edge repair of the mitral valve.', '');
is('History of AF, evaluated for TAVR.', '');
is('Known severe AS referred for TAVR.', '');
is('SAVR or TAVR to be discussed by the heart team.', '');
is('The patient declined TAVR.', '');
is('The aortic valve needs to be replaced.', '');
is('The aortic valve is to be replaced.', '');
is('[RECOMMENDATIONS] Mitral valve repair.', '');

// ---- not there, or in doubt
is('No prosthetic valve.', '');
is('There is no prosthetic aortic valve.', '');
is('No history of mitral valve repair.', '');
is('The aortic valve is not prosthetic.', '');
is('Prosthetic aortic valve: none.', '');
is('[AORTIC VALVE] Prosthetic valve: No.', '');
is('Possible bioprosthetic aortic valve.', '');
is('Probable prosthetic mitral valve.', '');
is('Query mechanical mitral valve.', '');
is('No prosthetic aortic valve stenosis.', 'aR');
is('No bioprosthetic mitral valve dysfunction.', 'mR');

// ---- the reason for the test: only what was done
is('[INDICATION] Status post TAVR.', 'aR');
is('[INDICATION] TAVR.', '');
is('Indication: s/p mitral valve repair.', 'mp');
is('Reason for study: TAVR.', '');
is('Indication: bioprosthetic aortic valve.', 'aR');
is('[HISTORY] Mitral valve repair 2015.', 'mp');

// ---- words that look alike
is('Native aortic valve with mild stenosis.', '');
is('Mild mitral annular calcification.', '');
is('Mitral ring calcification.', '');
is('Status post repair of the ascending aorta.', '');
is('[AORTIC VALVE] Status post repair of the ascending aorta.', '');
is('Status post aortic root replacement.', '');
is('Status post aortic repair.', '');
is('Valve-sparing aortic root replacement.', '');
is('Status post VSD repair with a prosthetic patch.', '');
is('Prosthetic aortic graft.', '');
is('ST elevation in aVR.', '');
is('Tissue Doppler mitral annular velocities are reduced.', '');
is('Mechanical dyssynchrony.', '');
is('Pulmonary artery band.', '');
is('[LEFT ATRIUM] Left atrial appendage clip in place.', '');
is('[MITRAL VALVE] LAA clip in place.', '');
is('[MITRAL VALVE] Limited cine clips.', '');
is('Normal aortic valve and mitral valve repair.', 'mp');
is('Status post balloon valvuloplasty of the mitral valve.', '');
is('Non-prosthetic aortic valve.', '');
is('STUDY QUALITY: limited by the mechanical aortic valve.', '');

// ---- short forms, labels and other ways to say it
is('Mitral valve: Bioprosthetic, normal function.', 'mR');
is('Aortic: bioprosthetic. Mitral: native.', 'aR');
is('AV: Bioprosthesis, mean gradient 14 mmHg.', 'aR');
is('Aortic valve: Not well seen. Bioprosthesis.', 'aR');
is('[AORTIC VALVE] Mechanical, opens well.', 'aR');
is('S/P MV REPAIR WITH RING.', 'mp');
is('AV replacement 2014.', 'aR');
is('Prosthetic AV with normal gradients.', 'aR');
is('Mechanical AV dyssynchrony.', '');
is('Aortic valve replaced.', 'aR');
is('Mitral valve repaired with a 30 mm ring.', 'mp');
is('The mitral valve appears to have been repaired.', 'mp');
is('The mitral valve was not repaired.', '');
is('Aortic valve is native, mitral valve is mechanical.', 'mR');
is('Both the aortic and mitral valves are prosthetic.', 'aR mR');
is('The mitral valve is native and there is a mechanical valve in the aortic position.', 'aR');
is('Transcatheter edge-to-edge repair (TEER) of the tricuspid valve.', 'tp');
is('MitraClip in the tricuspid position.', 'tp');
is('TEER.', 'mp');
is('Mild MVR.', ''); // a leak, not an operation
is('Post TAVR assessment: well seated valve, no leak.', 'aR');
is('Prosthetic valve endocarditis cannot be excluded in the aortic position.', 'aR');
is('Cannot exclude vegetation on the mechanical mitral valve.', 'mR');
is('Consider TEE to better assess the bioprosthetic mitral valve.', 'mR');
is('Referred for assessment of prosthetic aortic valve function.', 'aR');
is('Mitral valve repair with no significant regurgitation.', 'mp');
is('Surgery: mitral valve repair.', 'mp');
is('Unsuccessful attempt at mitral valve repair.', '');
is('Mitral valve repair not possible.', '');
is('Severe mitral regurgitation that warrants mitral valve repair.', '');
is('The patient will undergo mitral valve replacement.', '');
is('The patient has undergone mitral valve replacement.', 'mR');
is('TAVR next week.', '');
is('TAVR if symptoms develop.', '');
is('Mitral annular ring of calcification.', '');
is('Mechanical support with the aortic valve closed.', '');
is('Transcatheter tricuspid valve intervention.', ''); // which operation is not said
is('Status post mitral valve surgery.', '');
is('An aortic valve prosthesis is not present.', '');

// ---- the marks the calculator takes
{
  const M = (text, sts) => JSON.stringify(Object.fromEntries(Object.entries(T.marks(text, sts, RT)).map(([k, x]) => [k, x.v])));
  const eq = (got, want, what) => { n++; if (got !== want) { fail++; console.log(`FAIL ${what}: got ${got}, want ${want}`); } };
  eq(M('Status post TAVR.'), '{"x_pav":1}', 'TAVR marks the aortic valve as replaced');
  eq(M('Status post mitral valve repair.'), '{"x_pmv":2,"dd_x_mvi":1}', 'a mitral repair switches the diastolic chart off');
  eq(M('Status post tricuspid valve repair.'), '{"x_ptv":2}', 'a tricuspid repair does not');
  eq(M('Mitral valve repair in 2010. Mitral valve replacement in 2019.'), '{"x_pmv":1,"dd_x_mvi":1}', 'replaced after a repair');
  eq(M('Text with no valve.', [{ d: 'valve', valve: 'aortic', lesion: 'prosthesis', v: 'present', q: 'x' }]), '{"x_pav":1}', 'a statement matched by hand');
  eq(M('Text with no valve.', [{ d: 'valve', valve: 'aortic', lesion: 'prosthesis', v: 'none', q: 'x' }]), '{}', 'no prosthesis');
  n++;
  if (T.find('Normal LV size. Status post TAVR. Mild MR.', RT).aortic.q !== 'Status post TAVR.') { fail++; console.log('FAIL the quote is the sentence itself'); }
}
if (fail) { console.log(`${fail} of ${n} checks FAILED`); process.exit(1); }
console.log(`treated valves: ${n} made-up sentences and marks read as judged by hand`);
