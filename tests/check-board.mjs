import { readFileSync } from 'node:fs';

const [, , boardPath, snapshotPath] = process.argv;
if (!boardPath || !snapshotPath) { console.error('usage: node tests/check-board.mjs <board.json> <snapshot.json>'); process.exit(2); }
const board = JSON.parse(readFileSync(boardPath, 'utf8'));
const snap = JSON.parse(readFileSync(snapshotPath, 'utf8'));
const rows = Array.isArray(board) ? board : board.rows;
const protocols = new Map(snap.protocols.map((p) => [p.slug, p]));
const slugs = new Set(protocols.keys());
const wl = new Set(snap.watchlist);
const failures = [];
if (!Array.isArray(rows) || rows.length !== 198) failures.push(`rows ${rows?.length}, expected 198`);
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
  else {
    if (steps.length !== 6) failures.push(`step count ${r.slug}: ${steps.length}, expected 6`);
    for (const s of steps) if (typeof s !== 'string' || s.trim().length < 20 || s.trim().length > 600 || !s.includes('Cost:') || !s.includes('Time:')) failures.push(`bad step ${r.slug}: ${String(s).slice(0, 40)}`);
  }
  const v = r.verdicts?.['1000']?.['0.07'];
  if (!v || typeof v.net_usd !== 'number' || !['FARM', 'MARGINAL', 'SKIP'].includes(v.verdict)) {
    failures.push(`missing default verdict ${r.slug}`);
    continue;
  }
  const p = protocols.get(r.slug);
  if (!p) { failures.push(`unknown protocol ${r.slug}`); continue; }
  const gas = p.chains.includes('Ethereum') ? 12.5 : 1.6;
  const hold = p.listed_at === null ? 45 : (Math.max(0, Math.round((Date.parse(`${snap.as_of}T00:00:00Z`) - Date.parse(`${p.listed_at}T00:00:00Z`)) / 86400000)) < 180 ? 60 : (Math.max(0, Math.round((Date.parse(`${snap.as_of}T00:00:00Z`) - Date.parse(`${p.listed_at}T00:00:00Z`)) / 86400000)) < 730 ? 45 : 30));
  const gasTotal = gas * (3 + hold / 7);
  const spread = 0.003 * 1000;
  const forgone = (0.04 * hold * 1000) / 365;
  const slice = 0.07 * r.implied_value_usd * (1000 / p.tvl_usd);
  const net = slice - gasTotal - spread - forgone;
  const expected = net > 0 ? 'FARM' : net > -(gasTotal + spread) ? 'MARGINAL' : 'SKIP';
  if (Math.abs(v.slice_usd - slice) > 0.02 || Math.abs(v.net_usd - net) > 0.02 || v.verdict !== expected) failures.push(`Farm steps out of sync ${r.slug}: implied ${r.implied_value_usd}, verdict ${v.verdict} expected ${expected}, net ${v.net_usd} expected ${net.toFixed(2)}`);
  const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
  if (!steps || !steps[1]?.includes(money(r.implied_value_usd))) failures.push(`Farm steps out of sync ${r.slug}: step 2 lacks implied ${money(r.implied_value_usd)}`);
}
const byRank = [...rows].sort((a, b) => a.rank - b.rank);
for (let i = 0; i < byRank.length; i++) if (byRank[i].rank !== i + 1) { failures.push(`rank not 1..N at ${i + 1}`); break; }
for (let i = 1; i < byRank.length; i++) if (byRank[i].implied_value_usd > byRank[i - 1].implied_value_usd) { failures.push(`value rises at rank ${byRank[i].rank}`); break; }
if (new Set(rows.map((r) => r.implied_value_usd)).size < 2) failures.push('all implied values equal');
const missing = [...wl].filter((s) => !seen.has(s));
const rankedWatch = rows.filter((r) => r && r.watchlist).length;
if (missing.length) failures.push(`watchlist missing ${missing.length}: ${missing.slice(0, 3).join(',')}`);
if (rankedWatch !== wl.size) failures.push(`watchlist ranked ${rankedWatch}/${wl.size}`);
if (failures.length) { console.error(`FAIL board_file/sorted_by_value/coverage/farm_steps: ${failures.slice(0, 10).join(' | ')}`); process.exit(1); }
const counts = rows.reduce((a, r) => { a[r.verdicts['1000']['0.07'].verdict]++; return a; }, { FARM: 0, MARGINAL: 0, SKIP: 0 });
console.log(`PASS board_file sorted_by_value coverage farm_steps: ${rows.length} rows, ${rankedWatch}/${wl.size} watchlist, ranks 1-${rows.length}, 6 Cost:/Time: steps each, farm synced (FARM ${counts.FARM} / MARGINAL ${counts.MARGINAL} / SKIP ${counts.SKIP})`);
