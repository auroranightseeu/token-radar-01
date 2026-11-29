import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir=process.argv[2]??'screenshots';
const names=readdirSync(dir).filter(n=>!n.startsWith('.')).sort();
let failures=[];
if (names.length<3 || names.length>4) failures.push(`${names.length} images`);
for(const n of names){
  const p=join(dir,n), b=readFileSync(p), size=statSync(p).size;
  const png=b.slice(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
  const jpeg=b[0]===0xff&&b[1]===0xd8&&b[2]===0xff;
  if(!png&&!jpeg){failures.push(`${n} not png/jpeg`);continue;}
  if(size>524288) failures.push(`${n} ${size} > 512 KiB`);
  let w,h;
  if(png){w=b.readUInt32BE(16);h=b.readUInt32BE(20);} else {let i=2;while(i<b.length){if(b[i]!==0xff){i++;continue;}const m=b[i+1];if([0xc0,0xc1,0xc2,0xc3].includes(m)){h=b.readUInt16BE(i+5);w=b.readUInt16BE(i+7);break;}i+=2+b.readUInt16BE(i+2);}}
  if(Math.max(w,h)>1440) failures.push(`${n} long side ${w}x${h}`);
  if(Math.min(w,h)<800) failures.push(`${n} short side ${w}x${h}`);
  console.log(`${n}: ${size} bytes, ${w}x${h}`);
}
if(failures.length){console.error(`FAIL screenshots: ${failures.join(' | ')}`);process.exit(1);}
console.log(`PASS screenshots: ${names.length} valid images`);
