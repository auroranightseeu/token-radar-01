import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const dash = resolve(root, (process.argv[2] ?? 'out/dashboard').replace(/\/$/, ''));
const data = join(dirname(dash), 'data.js');
const chrome = process.env.CHROME_BIN ?? join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');

const html = readFileSync(join(dash, 'index.html'), 'utf8');
if (!html.includes('id="live-tab"') || !html.includes('id="live-view"')) {
  console.error('FAIL runtime: Already trading absent');
  process.exit(1);
}
if (!existsSync(chrome)) { console.error(`SKIP runtime: no Chromium at ${chrome}`); process.exit(0); }

const dump = (page) => execFileSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=4000', '--dump-dom', page], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// The click has to happen inside the page, so the page is copied beside data.js and a load hook
// presses #live-tab. No server, no network: file:// only.
function clickedDom() {
  const work = join(tmpdir(), `radar-click-${process.pid}`);
  rmSync(work, { recursive: true, force: true });
  mkdirSync(join(work, 'dashboard'), { recursive: true });
  cpSync(dash, join(work, 'dashboard'), { recursive: true });
  if (existsSync(data)) cpSync(data, join(work, 'data.js'));
  const page = join(work, 'dashboard', 'index.html');
  const source = readFileSync(page, 'utf8');
  writeFileSync(page, source.replace('</body>', '<script>window.addEventListener("load", function () { document.getElementById("live-tab").click(); });</script>\n</body>'));
  try { return dump(`file://${page}`); } finally { rmSync(work, { recursive: true, force: true }); }
}

try {
  const fail = [];
  const boardDom = dump(`file://${join(dash, 'index.html')}#focus=board`);
  const boardChecks = [['rows', /data-slug=/], ['integrity', /recomputed here/], ['kpis', /Headline measures/], ['accounting', /Protocol accounting/], ['live tab', /id="live-tab"/]];
  for (const [label, re] of boardChecks) if (!re.test(boardDom)) fail.push(`missing ${label}`);
  if (!/id="live-view"[^>]*hidden/.test(boardDom)) fail.push('live view already shown before any click');

  const liveDom = clickedDom();
  const liveChecks = [['Already trading title', /<h2 id="live-title">Already trading — comparison only<\/h2>/], ['mcap_usd label', /mcap_usd/], ['symbol label', /symbol/], ['gecko_id label', /gecko_id/]];
  for (const [label, re] of liveChecks) if (!re.test(liveDom)) fail.push(`missing ${label}`);
  if (/id="live-view"[^>]*hidden/.test(liveDom)) fail.push('live view still hidden after the tab click');
  if (!/id="board-view"[^>]*hidden/.test(liveDom)) fail.push('board view still shown after the tab click');
  if (!/<h2 id="board-title">Pre-token board \(hidden while comparing\)<\/h2>/.test(liveDom)) fail.push('board title did not change on the click');

  const liveRows = /id="live-rows"[\s\S]*?<\/tbody>/.exec(liveDom);
  const liveCount = liveRows ? (liveRows[0].match(/<tr data-slug=/g) ?? []).length : 0;
  if (liveCount !== 416) fail.push(`live rows rendered ${liveCount}, expected 416`);

  if (fail.length) { console.error(`FAIL runtime: ${fail.join(' | ')}`); process.exit(1); }
  console.log(`PASS runtime: file:// board rendered offline, #live-tab click switched to ${liveCount} trading rows and changed both view titles`);
} catch (e) {
  console.error(`FAIL runtime: ${String(e).slice(0, 200)}`);
  process.exit(1);
}
