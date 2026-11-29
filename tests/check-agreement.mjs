import { readFileSync } from 'node:fs';
const board=JSON.parse(readFileSync(process.argv[2]??'out/board.json','utf8')).rows;
const s=readFileSync(process.argv[3]??'out/data.js','utf8');
const body=s.slice(s.indexOf('window.RADAR = ')+15,s.indexOf(';\nwindow.RADAR_STAMP'));
const r=JSON.parse(body);
let failures=[];
if(board.length!==r.rows.length) failures.push(`row count ${board.length} vs data ${r.rows.length}`);
for(let i=0;i<Math.min(board.length,r.rows.length);i++){
 if(board[i].slug!==r.rows[i].slug||board[i].rank!==r.rows[i].rank||board[i].implied_value_usd!==r.rows[i].implied_value_usd){failures.push(`row ${i+1} disagrees`);break;}
}
const sum=board.reduce((s,r)=>s+r.implied_value_usd,0);
if(sum!==r.totals.implied_usd) failures.push(`total ${sum} vs ${r.totals.implied_usd}`);
if(failures.length){console.error(`FAIL agreement: ${failures.join(' | ')}`);process.exit(1);}
console.log(`PASS agreement: board/data ${board.length} rows, ${sum} implied total`);
