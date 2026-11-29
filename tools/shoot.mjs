// Take Signal's three screenshots with headless Chromium: the board, a protocol's detail view and a
// filtered view. Local tooling, not part of the entry's program: main.ts copies whatever
// screenshots/ holds. Run it after a build:
//
//   node tools/shoot.mjs
//
// It writes screenshots/1-board.png, 2-detail.png and 3-filtered.png at 1440x900, then reports the
// byte size of each so the 300-350 KB target can be checked before the dossier is built.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, copyFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const repo = resolve(new URL('..', import.meta.url).pathname);
const chrome = process.env.CHROME_BIN ?? join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
if (!existsSync(chrome)) {
  process.stderr.write(`shoot: no Chromium at ${chrome}; set CHROME_BIN\n`);
  process.exit(1);
}

const page = `file://${join(repo, 'out/dashboard/index.html')}`;
const views = [
  { file: '1-board.png', hash: '#focus=board' },
  { file: '2-detail.png', hash: `#open=${encodeURIComponent(process.argv[2] ?? 'figure-markets-prime')}` },
  { file: '3-filtered.png', hash: '#verdict=FARM&sort=net_per_hour&focus=board' },
];

mkdirSync(join(repo, 'screenshots'), { recursive: true });
for (const view of views) {
  const out = join(repo, 'screenshots', view.file);
  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1440,900',
    '--virtual-time-budget=6000',
    `--screenshot=${out}`,
    `${page}${view.hash}`,
  ], { stdio: ['ignore', 'ignore', 'ignore'] });
  process.stdout.write(`${view.file}: ${statSync(out).size} bytes\n`);
}

// The build copies screenshots/ into out/, so refresh that copy and the dossier it feeds.
for (const view of views) copyFileSync(join(repo, 'screenshots', view.file), join(repo, 'out/screenshots', view.file));
