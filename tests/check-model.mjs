import { readFileSync } from 'node:fs';
const s=readFileSync(process.argv[2]??'out/data.js','utf8');
const body=s.slice(s.indexOf('window.RADAR = ')+15,s.indexOf(';\nwindow.RADAR_STAMP'));
const r=JSON.parse(body),m=r.model;
let failures=[];
if(!m.value_terms.includes('size')) failures.push('value size term not kept');
if(!(m.value_table[0].loo < m.value_flat.loo && m.value_table[0].walkForward < m.value_flat.walkForward && m.value_table[0].fiveFold < m.value_flat.fiveFold)) failures.push('value term not better in all three tests');
if(!m.value_table.some(t=>t.term==='growth'&&!t.kept)) failures.push('growth not tested');
if(!m.value_table.some(t=>t.term==='age'&&!t.kept)) failures.push('age not tested');
const raw=m.coefficients.join(','), lit=/6\.964566512435253|0\.5222655485140022/.test(raw);
if(lit) failures.push('old coefficients copied');
if(!(m.odds_final_ten_fold < m.odds_base.tenFold && m.odds_final_walk_forward < m.odds_base.walkForward)) failures.push('odds not better than base');
if(!m.odds_table.some(t=>t.term==='cohort')) failures.push('no cohort odds term');
if(!(m.bands.coverage25>0.45&&m.bands.coverage25<0.55&&m.bands.coverage10>0.75&&m.bands.coverage10<0.85)) failures.push(`band coverage ${m.bands.coverage25}/${m.bands.coverage10}`);
if(failures.length){console.error(`FAIL model/odds/band: ${failures.join(' | ')}`);process.exit(1);}
console.log(`PASS model: value LOO ${m.value_table[0].loo} vs flat ${m.value_flat.loo}, WF ${m.value_table[0].walkForward} vs ${m.value_flat.walkForward}, 5-fold ${m.value_table[0].fiveFold} vs ${m.value_flat.fiveFold}`);
console.log(`PASS odds: final ${m.odds_final_ten_fold}/${m.odds_final_walk_forward} vs base ${m.odds_base.tenFold}/${m.odds_base.walkForward}`);
console.log(`PASS band: coverage ${m.bands.coverage25}/${m.bands.coverage10}, n=${m.bands.n}, P25-P75 x${m.bands.p25}-x${m.bands.p75}, P10-P90 x${m.bands.p10}-x${m.bands.p90}`);
