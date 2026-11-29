import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'out/dossier.json';
const raw = readFileSync(file);
const dossier = JSON.parse(raw.toString('utf8'));
const text = dossier.text ?? '';
const failures = [];
const method = text.indexOf('### METHOD.md');
const css = text.indexOf('### app.css');
const bytes = Buffer.byteLength(text, 'utf8');
if (method < 0) failures.push('METHOD.md not first');
else if (css < 0) failures.push('app.css section absent');
else if (!(method < css)) failures.push(`METHOD.md offset ${method} >= app.css offset ${css}`);
if (bytes > 65_536) failures.push(`text ${bytes} > 65536 bytes`);
if (text.includes('[Cut at ')) failures.push('text contains [Cut at ...]');
if (raw.length > 1_405_768) failures.push(`dossier ${raw.length} > 1405768 bytes`);
if (failures.length) {
  console.error(`FAIL dossier_order: ${failures.join(' | ')}`);
  process.exit(1);
}
console.log(`PASS dossier_order: METHOD.md at byte ${method}, app.css at ${css}, text ${bytes} B, dossier ${raw.length} B`);
