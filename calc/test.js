const R = require('./classify.js'); const D = require('./reference.json');
const rows = D.tables.flatMap(t => t.rows.filter(r => r.id));
const get = id => rows.find(r => r.id === id);
let fail = 0;
const check = (id, sex, v, expect) => { const r = R.classify(get(id), sex, v); const got = r.status === 'graded' ? r.grades[0] : r.status;
  if (got !== expect){ fail++; console.log('FAIL', id, sex, v, '→', got, '| expected', expect, '|', r.message); } };
// spot checks straight from the images
check('lvedv','M',150,'normal'); check('lvedv','M',151,'mild'); check('lvedv','M',150.4,'boundary'); /* Dec 13: between 62–150 and 151–174, not rounded */ check('lvedv','M',61.6,'normal'); /* the outer edge still rounds */ check('lvedv','M',201,'severe');
check('lvedv','F',107,'mild'); check('lvedv','F',131,'severe'); check('lvedv_i','F',62,'mild'); check('lvedv','M',50,'below');
check('lvef','M',52,'normal'); check('lvef','M',51,'mild'); check('lvef','F',53,'mild'); check('lvef','F',54,'normal'); check('lvef','M',29,'severe'); check('lvef','M',30,'moderate'); check('lvef','M',75,'above');
check('lvef',undefined,55,'needs-sex');
check('ivsd','F',1.0,'mild'); check('ivsd','M',1.0,'normal'); check('lvmass_lin_i','F',96,'mild'); check('lvmass_lin_i','M',116,'mild');
check('lavi','M',34,'normal'); check('lavi','F',35,'mild'); check('lavi','M',49,'severe');
check('rv_basal',undefined,4.0,'normal'); check('rv_basal',undefined,4.1,'mild'); check('rv_basal',undefined,4.5,'moderate'); check('rv_basal',undefined,5.0,'severe');
check('tapse',undefined,1.8,'normal'); check('tapse',undefined,1.5,'mild'); check('tapse',undefined,1.1,'moderate'); check('tapse',undefined,1.0,'severe'); check('tapse',undefined,1.3,'boundary');
check('rv_s',undefined,10,'normal'); check('rv_s',undefined,6,'moderate');
check('rv_fws',undefined,-18,'mild'); check('rv_fws',undefined,-10,'severe'); check('rv_3d_ef',undefined,39,'moderate'); check('rv_3d_ef',undefined,42,'mild');
check('trv',undefined,2.7,'normal'); check('trv',undefined,3.15,'moderate'); check('trv',undefined,3.6,'severe');
check('rvsp',undefined,34,'normal'); check('rvsp',undefined,34.4,'normal'); check('rvsp',undefined,50,'moderate');
check('ravi_al',undefined,39,'moderate'); check('ravi_al',undefined,38,'mild'); check('ravi_al',undefined,40,'moderate');   // Dec 2: printed “>39” read as >38 (flagged for Atul)
check('rap',undefined,8,'mild'); check('rv_dt',undefined,57,'boundary'); check('rv_dt',undefined,250,'above');
console.log(fail ? fail+' spot checks failed' : 'all spot checks pass');
console.log('\nPrinted gaps/overlaps found by the sweep:');
for (const r of rows){ for (const f of R.audit(r)) console.log(' ', r.id, f.sex, f.status, f.used, '-', f.message); }
