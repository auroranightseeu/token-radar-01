import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dashboard';
const names = readdirSync(dir).filter(n=>!n.startsWith('.')).sort();
const files = names.filter(n=>statSync(join(dir,n)).isFile());
let failures=[];
if (!files.includes('index.html')) failures.push('no index.html');
if (!files.some(n=>n.endsWith('.css'))) failures.push('no css');
if (!files.some(n=>n.endsWith('.js'))) failures.push('no js');
if (files.length>400) failures.push(`too many files ${files.length}`);
let bytes=0;
for (const n of files) {
  const p=join(dir,n), st=statSync(p); bytes+=st.size;
  if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(n)) failures.push(`bad name ${n}`);
  if (/\.(html|css|js|mjs|json|svg|md|txt)$/.test(n)) {
    const s=readFileSync(p,'utf8');
    if (/https?:\/\//.test(s)) failures.push(`network address in ${n}`);
  }
}
if (bytes>4*1024*1024) failures.push(`too many bytes ${bytes}`);
if (bytes>65536) failures.push(`dashboard source ${bytes} > 65536`);
if (failures.length){console.error(`FAIL dashboard_files: ${failures.join(' | ')}`);process.exit(1);}
console.log(`PASS dashboard_files: ${files.length} files, ${bytes} bytes, no http(s)`);
