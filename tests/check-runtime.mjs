import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root=resolve(new URL('..',import.meta.url).pathname);
const chrome=process.env.CHROME_BIN??join(homedir(),'.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
if(!existsSync(chrome)){console.error(`SKIP runtime: no Chromium at ${chrome}`);process.exit(0);}
const page=`file://${join(root,'out/dashboard/index.html')}`;
try{
 const dom=execFileSync(chrome,['--headless=new','--no-sandbox','--disable-gpu','--virtual-time-budget=4000','--dump-dom',page+'#focus=board'],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
 const checks=[['rows',/data-slug=/g],['integrity',/recomputed here/],['kpis',/Headline measures/],['accounting',/Protocol accounting/]];
 const fail=[];
 for(const [label,re] of checks){ if(!re.test(dom)) fail.push(`missing ${label}`); }
 if(fail.length){console.error(`FAIL runtime: ${fail.join(' | ')}`);process.exit(1);}
 console.log('PASS runtime: file:// dashboard rendered rows, KPIs, accounting and integrity with no network');
}catch(e){console.error(`FAIL runtime: ${String(e).slice(0,200)}`);process.exit(1);}
