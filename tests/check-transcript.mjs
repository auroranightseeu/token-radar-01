import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const kit = process.argv[2] ?? process.env.MAKEFUN_KIT ?? '/home/hatch/workspace/make-fun/kit/token-radar-01-kit';
const repo = new URL('..', import.meta.url).pathname;
const transcripts = process.argv[3] ?? process.env.MAKEFUN_TRANSCRIPTS_DIR;
const args = ['check', '--kit', kit, '--repo', repo, '--worktree'];
if (transcripts) args.push('--transcripts', transcripts);
try {
  const out = execFileSync('node', [join(kit, 'cli/makefun.mjs'), ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 });
  console.log(out.split('\n').filter(l => /FAIL|PASS|not ready|passed/.test(l)).join('\n'));
  if (/not ready|FAIL\s/.test(out)) { console.error('FAIL transcript: kit check reports not ready'); process.exit(1); }
  console.log('PASS transcript: kit check ready');
} catch (e) {
  const out = String(e.stdout ?? '');
  console.log(out.split('\n').filter(l => /FAIL|PASS|not ready|passed/.test(l)).join('\n'));
  console.error('FAIL transcript: kit check reports not ready');
  process.exit(1);
}
