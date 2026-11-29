import { readFileSync } from 'node:fs';

const [, , boardPath, snapshotPath] = process.argv;
if (!boardPath || !snapshotPath) { console.error('usage: node tests/check-board.mjs <board.json> <snapshot.json>'); process.exit(2); }
const board = JSON.parse(readFileSync(boardPath, 'utf8'));
const snap = JSON.parse(readFileSync(snapshotPath, 'utf8'));
const rows = Array.isArray(board) ? board : board.rows;
const slugs = new Set(snap.protocols.map(p => p.slug));
const wl = new Set(snap.watchlist);
let failures = [];
if (!Array.isArray(rows) || rows.length < 100 || rows.length > 4000) failures.push(`rows ${rows?.length}`);
const seen = new Set();
let sorted = true;
for (const r of rows) {
  if (!r || typeof r.slug !== 'string' || !slugs.has(r.slug)) { failures.push(`unknown slug ${r?.slug}`); continue; }
  if (seen.has(r.slug)) failures.push(`duplicate slug ${r.slug}`); seen.add(r.slug);
  if (typeof r.name !== 'string' || !r.name.trim()) failures.push(`empty name ${r.slug}`);
  if (!Number.isInteger(r.rank) || r.rank < 1) failures.push(`bad rank ${r.slug}`);
  if (!Number.isInteger(r.implied_value_usd) || r.implied_value_usd < 1 || r.implied_value_usd > 100000000000000) failures.push(`bad implied ${r.slug}`);
  const steps = r.farm_steps;
  if (!Array.isArray(steps) || steps.length < 3 || steps.length > 12) failures.push(`step count ${r.slug}`);
  else for (const s of steps) if (typeof s !== 'string' || s.trim().length < 20 || s.trim().length > 600 || !s.includes('Cost:') || !s.includes('Time:')) failures.push(`bad step ${r.slug}: ${String(s).slice(0,40)}`);
}
const byRank = [...rows].sort((a,b)=>a.rank-b.rank);
for (let i=0;i<byRank.length;i++) if (byRank[i].rank !== i+1) { failures.push(`rank not 1..N at ${i+1}`); break; }
for (let i=1;i<byRank.length;i++) if (byRank[i].implied_value_usd > byRank[i-1].implied_value_usd) { failures.push(`value rises at rank ${byRank[i].rank}`); break; }
if (new Set(rows.map(r=>r.implied_value_usd)).size < 2) failures.push('all implied values equal');
const missing = [...wl].filter(s=>!seen.has(s)); if (missing.length) failures.push(`watchlist missing ${missing.length}: ${missing.slice(0,3).join(',')}`);
if (failures.length) { console.error(`FAIL board_file/sorted_by_value/coverage/farm_steps: ${failures.slice(0,10).join(' | ')}`); process.exit(1); }
console.log(`PASS board_file sorted_by_value coverage farm_steps: ${rows.length} rows, ${wl.size}/${wl.size} watchlist, ranks 1-${rows.length}`);
