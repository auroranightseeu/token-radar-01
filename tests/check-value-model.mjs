import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'out/data.js';
const source = readFileSync(file, 'utf8');
const start = source.indexOf('window.RADAR = ');
const marker = ';\nwindow.RADAR_STAMP';
const end = source.indexOf(marker);
if (start < 0 || end < start) {
  console.error('FAIL value_model: cannot read window.RADAR from data.js');
  process.exit(1);
}
const radar = JSON.parse(source.slice(start + 'window.RADAR = '.length, end));
const rows = radar.rows;
const failures = [];
if (!Array.isArray(rows) || rows.length !== 198) failures.push(`rows ${rows?.length}, expected 198`);

let liveGrowth = 0;
let liveMaturity = 0;
let arithmeticBad = 0;
for (const row of rows ?? []) {
  const g = Number(row.growth_multiplier);
  const m = Number(row.maturity_multiplier);
  const curve = Number(row.curve_value_usd);
  const launch = Number(row.value_if_launch_usd);
  if (!Number.isFinite(g) || !Number.isFinite(m) || !Number.isFinite(curve) || !Number.isFinite(launch)) {
    arithmeticBad++;
    continue;
  }
  if (Math.abs(g - 1) > 1e-6) liveGrowth++;
  if (Math.abs(m - 1) > 1e-6) liveMaturity++;
  const rebuilt = Math.round(curve * g * m);
  if (Math.abs(rebuilt - launch) > Math.max(2, Math.round(curve * 0.0005))) arithmeticBad++;
}

const terms = Array.isArray(radar.model?.value_table) ? radar.model.value_table.map((t) => t.term) : [];
if (!terms.includes('growth') || !terms.includes('age')) failures.push(`value_table terms ${terms.join(',')} lack growth/age`);
if (liveGrowth === 0 || liveMaturity === 0) failures.push(`multipliers not live: growth ${liveGrowth}, maturity ${liveMaturity}`);
if (arithmeticBad > 0) failures.push(`${arithmeticBad} rows do not follow curve x growth x maturity`);

const baseline = radar.model?.value_flat;
if (!baseline || !Number.isFinite(baseline.loo) || !Number.isFinite(baseline.walkForward) || !Number.isFinite(baseline.fiveFold)) {
  failures.push('missing flat baseline holdouts');
}

const baselineRows = (rows ?? []).map((row) => ({
  slug: row.slug,
  value: Number(row.curve_value_usd) * Number(row.token_odds),
})).sort((a, b) => b.value - a.value || (a.slug < b.slug ? -1 : 1));
const baseRanks = new Map(baselineRows.map((row, i) => [row.slug, i + 1]));
const changed = (rows ?? []).filter((row) => row.rank !== baseRanks.get(row.slug)).length;
if (changed < 100) failures.push(`rank churn ${changed}/198 vs curve-only baseline, expected at least 100`);

if (failures.length) {
  console.error(`FAIL value_model: ${failures.join(' | ')}`);
  process.exit(1);
}
console.log(`PASS value_model: growth ${liveGrowth}/198, maturity ${liveMaturity}/198, churn ${changed}/198, arithmetic ${198 - arithmeticBad}/198`);
