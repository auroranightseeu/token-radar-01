import { readFileSync } from 'node:fs';

const dir = (process.argv[2] ?? 'out/dashboard').replace(/\/$/, '');
const html = readFileSync(`${dir}/index.html`, 'utf8');
const app = readFileSync(`${dir}/app.js`, 'utf8');
const dataPath = `${dir}/../data.js`;
let radar = null;
try {
  const source = readFileSync(dataPath, 'utf8');
  const body = source.slice(source.indexOf('window.RADAR = ') + 15, source.indexOf(';\nwindow.RADAR_STAMP'));
  radar = JSON.parse(body);
} catch {}
const failures = [];

if (!html.includes('Already trading')) failures.push('Already trading absent');
if (!html.includes('id="live-tab"') || !html.includes('id="live-view"')) failures.push('live tab/view absent');
if (!html.includes('mcap_usd') || !html.includes('symbol') || !html.includes('gecko_id')) failures.push('token columns absent');
if (!app.includes("setView('live')") || !app.includes("getElementById('live-tab')") && !app.includes("$('live-tab')")) failures.push('live tab click not wired');
if (!app.includes('D.live') || !app.includes('live-rows')) failures.push('live rows not rendered from D.live');
if (radar === null) failures.push('data.js unreadable');
else {
  if (!Array.isArray(radar.live) || radar.live.length !== 416) failures.push(`D.live rows ${radar.live?.length}, expected 416`);
  if (radar.live && radar.live.some((r) => !('mcap_usd' in r) || !('symbol' in r) || !('gecko_id' in r))) failures.push('live rows lack token fields');
}

if (failures.length) {
  console.error(`FAIL live_view: ${failures.join(' | ')}`);
  process.exit(1);
}
console.log(`PASS live_view: ${radar.live.length} rows, Already trading tab, mcap_usd/symbol/gecko_id columns, offline click wiring`);
