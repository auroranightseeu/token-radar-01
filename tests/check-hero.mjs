import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const dash = resolve(root, (process.argv[2] ?? 'out/dashboard').replace(/\/$/, ''));
const data = join(resolve(dash, '..'), 'data.js');
const chrome = process.env.CHROME_BIN ?? join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const html = readFileSync(join(dash, 'index.html'), 'utf8');
if (!html.includes('id="hero"')) {
  console.error('FAIL hero: hero panel absent');
  process.exit(1);
}
if (!existsSync(chrome)) { console.error(`SKIP hero: no Chromium at ${chrome}`); process.exit(0); }
try {
  const dom = execFileSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=5000', '--dump-dom', `file://${join(dash, 'index.html')}#focus=board`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const script = readFileSync(data, 'utf8');
  const radar = JSON.parse(script.slice(script.indexOf('window.RADAR = ') + 15, script.indexOf(';\nwindow.RADAR_STAMP')));
  const h = radar.model.value_holdouts;
  const expected = [
    String(radar.rows.length),
    String(radar.audit.trading),
    radar.watchlist.ranked_count + ' / ' + radar.watchlist.expected_count,
    '$' + Math.round(radar.totals.implied_usd).toLocaleString('en-US'),
    h.loo.toFixed(4), h.fiveFold.toFixed(4), h.timeSplit.median_miss.toFixed(4),
    radar.model.odds_final_ten_fold.toFixed(4), radar.model.odds_final_walk_forward.toFixed(4),
    'implied = curve(TVL) × growth × maturity × token_odds',
  ];
  const hero = /<section class="hero"[\s\S]*?<\/section>/.exec(dom);
  const fail = expected.filter((value) => !hero || !hero[0].includes(value));
  const best = radar.rows.filter((r) => r.verdicts['1000']['0.07'].verdict === 'FARM').sort((a, b) => b.verdicts['1000']['0.07'].net_per_hour - a.verdicts['1000']['0.07'].net_per_hour)[0];
  const net = best ? best.verdicts['1000']['0.07'].net_per_hour : 0;
  const netText = (net >= 0 ? '+' : '-') + '$' + Math.abs(net).toFixed(2);
  if (!best || !hero[0].includes(best.name) || !hero[0].includes(netText)) fail.push(`best net/hour ${netText}`);
  if (fail.length) { console.error(`FAIL hero: ${fail.join(' | ')}`); process.exit(1); }
  console.log(`PASS hero: ${radar.rows.length}/${radar.audit.trading}/${radar.watchlist.ranked_count}-${radar.watchlist.expected_count}, $${radar.totals.implied_usd}, blind tests and best net/hour ${best.name}`);
} catch (e) {
  console.error(`FAIL hero: ${String(e).slice(0, 200)}`);
  process.exit(1);
}
