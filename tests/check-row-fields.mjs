import { readFileSync } from 'node:fs';

const [, , boardPath = 'out/board.json', dataPath = 'out/data.js', snapshotPath] = process.argv;
const board = JSON.parse(readFileSync(boardPath, 'utf8'));
const rows = Array.isArray(board) ? board : board.rows;
const source = readFileSync(dataPath, 'utf8');
const start = source.indexOf('window.RADAR = ') + 'window.RADAR = '.length;
const end = source.indexOf(';\nwindow.RADAR_STAMP');
if (start < 15 || end < start) { console.error('FAIL row_fields: cannot read window.RADAR from data.js'); process.exit(1); }
const data = JSON.parse(source.slice(start, end));

const snapshot = snapshotPath ? JSON.parse(readFileSync(snapshotPath, 'utf8')) : null;
const bySlug = new Map(snapshot ? snapshot.protocols.map((p) => [p.slug, p]) : []);
const KEYS = ['token_odds', 'mcap_usd', 'symbol', 'gecko_id'];
const failures = [];

if (!Array.isArray(rows) || rows.length !== 198) failures.push(`row count ${rows?.length}, expected 198`);
if (!Array.isArray(data.rows) || data.rows.length !== rows?.length) failures.push(`data rows ${data.rows?.length} vs board ${rows?.length}`);

for (let i = 0; i < rows.length; i++) {
  const r = rows[i];
  for (const key of KEYS) if (!(key in r)) failures.push(`row ${i + 1} ${r.slug}: missing ${key}`);
  if (typeof r.token_odds !== 'number' || r.token_odds !== r.odds) failures.push(`row ${i + 1} ${r.slug}: token_odds ${r.token_odds} != odds ${r.odds}`);
  if (typeof r.implied_value_usd !== 'number' || !Number.isFinite(r.implied_value_usd) || r.token_odds <= 0 || r.token_odds > 1) failures.push(`row ${i + 1} ${r.slug}: bad implied or token_odds`);
  else {
    const impliedFromRounded = Math.round(r.value_if_launch_usd * r.token_odds);
    const tolerance = Math.max(2, Math.round(r.value_if_launch_usd * 0.00005));
    if (Math.abs(r.implied_value_usd - impliedFromRounded) > tolerance) failures.push(`row ${i + 1} ${r.slug}: implied ${r.implied_value_usd} does not follow token_odds ${r.token_odds}`);
  }
  const sourceRow = data.rows[i];
  if (sourceRow && KEYS.some((key) => sourceRow[key] !== r[key])) failures.push(`row ${i + 1} ${r.slug}: data.js identity fields disagree with board`);
  const p = bySlug.get(r.slug);
  if (p) {
    if (r.mcap_usd !== (typeof p.mcap_usd === 'number' ? p.mcap_usd : null)) failures.push(`row ${i + 1} ${r.slug}: mcap_usd differs from snapshot`);
    if (r.symbol !== (typeof p.symbol === 'string' ? p.symbol : null)) failures.push(`row ${i + 1} ${r.slug}: symbol differs from snapshot`);
    if (r.gecko_id !== (typeof p.gecko_id === 'string' ? p.gecko_id : null)) failures.push(`row ${i + 1} ${r.slug}: gecko_id differs from snapshot`);
  }
  if (failures.length > 12) break;
}

if (failures.length) { console.error(`FAIL row_fields: ${failures.slice(0, 12).join(' | ')}`); process.exit(1); }
console.log(`PASS row_fields: ${rows.length}/${rows.length} rows carry token_odds, mcap_usd, symbol, gecko_id; token_odds matches implied`);
