import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root=new URL('..',import.meta.url).pathname;
const {buildDossier}=await import(pathToFileURL(join(root,'vendor/makefun-board.ts')).href);
const out=process.argv[2]??join(root,'out');
const a=buildDossier(out,{text_max_bytes:65536,screenshots:{max:4,max_bytes:524288},dashboard:{max_files:400,max_bytes:4194304}});
const b=buildDossier(out,{text_max_bytes:65536,screenshots:{max:4,max_bytes:524288},dashboard:{max_files:400,max_bytes:4194304}});
const sa=createHash('sha256').update(a).digest('hex'),sb=createHash('sha256').update(b).digest('hex');
const committed=readFileSync(join(out,'dossier.json'));
const sc=createHash('sha256').update(committed).digest('hex');
let fail=[];
if(sa!==sb) fail.push(`two builds differ ${sa} vs ${sb}`);
if(sc!==sa) fail.push(`committed dossier ${sc} differs from rebuilt ${sa}`);
if(committed.length>1572864) fail.push(`dossier ${committed.length} > 1.5 MiB`);
if(fail.length){console.error(`FAIL dossier_matches: ${fail.join(' | ')}`);process.exit(1);}
console.log(`PASS dossier_matches: sha256 ${sa}, ${committed.length} bytes <= 1.5 MiB`);
