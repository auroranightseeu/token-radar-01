import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'out/data.js';
const source = readFileSync(file, 'utf8');
const body = source.slice(source.indexOf('window.RADAR = ') + 15, source.indexOf(';\nwindow.RADAR_STAMP'));
const radar = JSON.parse(body);
const model = radar.model;
const failures = [];
const terms = Array.isArray(model.value_table) ? model.value_table : [];

function readMisses(term) {
  const row = terms.find((t) => t.term === term);
  if (!row) return null;
  return { loo: Number(row.loo), walkForward: Number(row.walkForward), fiveFold: Number(row.fiveFold), deltaLoo: Number(row.deltaLoo), deltaWalkForward: Number(row.deltaWalkForward), deltaFiveFold: Number(row.deltaFiveFold), kept: row.kept === true };
}

const size = readMisses('size');
const growth = readMisses('growth');
const age = readMisses('age');
const flat = model.value_flat;
if (!flat || !Number.isFinite(flat.loo) || !Number.isFinite(flat.walkForward) || !Number.isFinite(flat.fiveFold)) failures.push('missing value_flat loo/walkForward/fiveFold');
if (!size || !growth || !age) failures.push('value_table lacks size/growth/age');
if (!Array.isArray(model.value_terms) || !model.value_terms.includes('growth') || !model.value_terms.includes('age')) failures.push('value_terms lacks growth/age');

for (const [name, row] of [['growth', growth], ['age', age]]) {
  if (!row) continue;
  for (const key of ['loo', 'walkForward', 'fiveFold']) if (!Number.isFinite(row[key])) failures.push(`${name} missing ${key}`);
  if (row.kept && row.deltaLoo > 0) failures.push(`${name} kept with deltaLoo +${row.deltaLoo}`);
  if (row.kept && row.deltaWalkForward > 0) failures.push(`${name} kept with deltaWalkForward +${row.deltaWalkForward}`);
  if (row.kept && row.deltaFiveFold > 0) failures.push(`${name} kept with deltaFiveFold +${row.deltaFiveFold}`);
}

if (flat && growth && age) {
  if (!(growth.loo <= flat.loo)) failures.push(`growth LOO ${growth.loo} worse than flat ${flat.loo}`);
  if (!(growth.fiveFold <= flat.fiveFold)) failures.push(`growth 5-fold ${growth.fiveFold} worse than flat ${flat.fiveFold}`);
  if (!(age.loo <= flat.loo)) failures.push(`age LOO ${age.loo} worse than flat ${flat.loo}`);
  if (!(age.fiveFold <= flat.fiveFold)) failures.push(`age 5-fold ${age.fiveFold} worse than flat ${flat.fiveFold}`);
}

const holdouts = model.value_holdouts;
if (!holdouts || !holdouts.timeSplit || !Number.isFinite(holdouts.timeSplit.median_miss) || !Number.isFinite(holdouts.timeSplit.test_n)) {
  failures.push('missing time-split median miss or test row count');
} else {
  if (holdouts.timeSplit.test_n < 10) failures.push(`time-split test rows ${holdouts.timeSplit.test_n}, expected at least 10`);
  if (!holdouts.timeSplit.limitation || !/listed_at/.test(holdouts.timeSplit.limitation)) failures.push('time-split limitation must name listed_at null rows');
}

if (!(model.odds_final_ten_fold < model.odds_base.tenFold && model.odds_final_walk_forward < model.odds_base.walkForward)) failures.push('odds not better than base');
if (!model.odds_table.some((t) => t.term === 'cohort')) failures.push('no cohort odds term');
if (!(model.bands.coverage25 > 0.45 && model.bands.coverage25 < 0.55 && model.bands.coverage10 > 0.75 && model.bands.coverage10 < 0.85)) failures.push(`band coverage ${model.bands.coverage25}/${model.bands.coverage10}`);

if (failures.length) {
  console.error(`FAIL model/odds/band/time-split: ${failures.join(' | ')}`);
  process.exit(1);
}
console.log(`PASS model: value LOO ${growth.loo}/${age.loo} vs flat ${flat.loo}, WF ${growth.walkForward}/${age.walkForward} vs ${flat.walkForward}, 5-fold ${growth.fiveFold}/${age.fiveFold} vs ${flat.fiveFold}`);
console.log(`PASS time-split: cutoff ${holdouts.timeSplit.cutoff}, train ${holdouts.timeSplit.train_n}, test ${holdouts.timeSplit.test_n}, median miss ${holdouts.timeSplit.median_miss}, baseline ${holdouts.timeSplit.baseline_miss}, listed_at null ${holdouts.timeSplit.listed_at_null}`);
console.log(`PASS odds: final ${model.odds_final_ten_fold}/${model.odds_final_walk_forward} vs base ${model.odds_base.tenFold}/${model.odds_base.walkForward}`);
console.log(`PASS band: coverage ${model.bands.coverage25}/${model.bands.coverage10}, n=${model.bands.n}, P25-P75 x${model.bands.p25}-x${model.bands.p75}, P10-P90 x${model.bands.p10}-x${model.bands.p90}`);
