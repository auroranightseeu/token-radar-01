// Signal: a token launch radar (make.fun token-radar-01).
//
// Reads the sealed snapshot, sorts every protocol into one of three lanes, fits the value model and
// the token odds on the protocols whose token already trades, and writes:
//
//   /output/board.json    the ranked board, one row per pre-token protocol, with farm steps
//   /output/data.js       the same numbers, as the script the page reads
//   /output/dashboard/    the page: index.html, app.css, app.js, METHOD.md
//   /output/screenshots/  the three views the judge reads
//   /output/dossier.json  what the judge reads, built by the vendored make.fun library
//
// Run outside the grader with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const TEXT_MAX_BYTES = 65_536;
const DASHBOARD_CAPS = { max_files: 400, max_bytes: 4_194_304 };
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const PLAIN_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** A `--flag value` or `--flag=value` argument, or the fallback. */
function flag(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at !== -1 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const joined = process.argv.find((a) => a.startsWith(`--${name}=`));
  return joined === undefined ? fallback : joined.slice(name.length + 3);
}

function fail(message: string): never {
  process.stderr.write(`signal: ${message}\n`);
  process.exit(1);
}

const inputRoot = flag('input', '/input');
const inputFile = inputRoot.endsWith('.json') ? inputRoot : join(inputRoot, 'snapshot.json');
if (!existsSync(inputFile)) fail(`no snapshot at ${inputFile}; pass --input <snapshot.json|directory>`);

const started = Date.now();
const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);

const issue = boardIssue(board, snapshot);
if (issue !== null) fail(`the board the model wrote would fail the gate: ${issue}`);
if (radar.audit.other !== 0) fail(`the audit leaves ${radar.audit.other} protocols in no lane`);

const outDir = flag('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
mkdirSync(outDir, { recursive: true });

writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ as_of: snapshot.as_of, rows: board })}\n`);
writeFileSync(join(outDir, 'data.js'), dataScript(radar));

/** Copy the regular files of one directory, skipping dot names, and say what was copied. */
function copyPlain(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    if (!PLAIN_NAME.test(name)) fail(`${from}/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

const page = copyPlain(join(HERE, 'dashboard'), join(outDir, 'dashboard'));
if (!page.includes('index.html') || !page.some((n) => n.endsWith('.css')) || !page.some((n) => n.endsWith('.js'))) {
  fail(`dashboard/ holds ${page.join(', ')}: the gate reads index.html, one .css and one .js`);
}
const shots = copyPlain(join(HERE, 'screenshots'), join(outDir, 'screenshots'));
if (shots.length < 3) fail(`screenshots/ holds ${shots.length}: hand in three views (board, detail, filtered)`);

writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: DASHBOARD_CAPS }),
);

const seconds = ((Date.now() - started) / 1000).toFixed(2);
process.stdout.write(
  `signal: ${snapshot.protocols.length} protocols -> ${radar.audit.ranked} ranked, ${radar.audit.trading} already trading, ${radar.audit.product} products, ${radar.audit.other} other\n` +
    `signal: value terms [${radar.model.value_terms.join(', ')}], LOO ${radar.model.value_table[0]?.loo ?? 0} vs flat ${radar.model.value_flat.loo}; odds Brier ${radar.model.odds_final_ten_fold} vs base ${radar.model.odds_base.tenFold}\n` +
    `signal: top ${radar.rows[0]?.name} $${radar.rows[0]?.implied_value_usd.toLocaleString('en-US')}; FARM ${radar.totals.farm} / MARGINAL ${radar.totals.marginal} / SKIP ${radar.totals.skip}\n` +
    `signal: wrote board.json, data.js, dashboard/ (${page.length} files), screenshots/ (${shots.length}), dossier.json in ${seconds}s\n`,
);
