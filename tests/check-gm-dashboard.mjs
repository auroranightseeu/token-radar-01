import { readFileSync } from 'node:fs';

const dir = process.argv[2] ?? 'dashboard';
const app = readFileSync(`${dir.replace(/\/$/, '')}/app.js`, 'utf8');
const required = ['Growth multiplier (2w / slope)', 'Maturity multiplier (age)', 'curve(TVL)', '× growth', '× maturity', 'Cohort baseline (before fitted terms)'];
const failures = required.filter((needle) => !app.includes(needle)).map((needle) => `missing ${needle}`);
if (failures.length) {
  console.error(`FAIL gm_dashboard: ${failures.join(' | ')}`);
  process.exit(1);
}
console.log(`PASS gm_dashboard: ${required.length} labels expose growth, age, curve and cohort arithmetic`);
