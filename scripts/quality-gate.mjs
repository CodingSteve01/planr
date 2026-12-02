#!/usr/bin/env node
// One command for every deterministic check a change needs: `npm run quality`.
// Hooks and CI use the same list. Every check runs (a failure does not hide the
// next one), each writes to its own log file, and the summary has one line per
// check: PASS|name, FAIL|name|first error line, SKIP|name|reason, then GATE|PASS or GATE|FAIL.
//
//   npm run quality                  everything except the test suite
//   npm run quality -- --tests       with the suite and its coverage floor
//   npm run quality -- --json        the summary as one JSON object
//   npm run quality -- --strict      a missing tool fails instead of being skipped (CI)
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = new Set(process.argv.slice(2));
const strict = args.has('--strict') || Boolean(process.env.CI);
const checks = [
  { name: 'format', run: ['format:check'] },
  { name: 'lint', run: ['lint'] },
  { name: 'duplicates', run: ['dup'] },
  { name: 'deadcode', run: ['deadcode'] },
  { name: 'versions', run: ['version:check'] },
  { name: 'security', run: ['security'], tool: 'semgrep' },
  { name: 'private', run: ['private'] },
  ...(args.has('--tests') ? [{ name: 'test', run: ['test:coverage'] }] : []),
];

const has = tool => spawnSync(tool, ['--version'], { stdio: 'ignore' }).status === 0;
const dir = mkdtempSync(join(tmpdir(), 'quality-gate.'));
const results = [];

for (const { name, run, tool } of checks) {
  if (tool && !has(tool)) {
    results.push(strict ? ['FAIL', name, `${tool} not installed (--strict)`] : ['SKIP', name, `${tool} not installed`]);
    continue;
  }
  const log = join(dir, `${name}.log`);
  // Output goes to a file, never through a pipe: the exit code stays the check's own.
  const r = spawnSync('sh', ['-c', `npm run --silent ${run.join(' ')} > "${log}" 2>&1`]);
  if (r.status === 0) {
    results.push(['PASS', name, log]);
    continue;
  }
  const first =
    readFileSync(log, 'utf8')
      .split('\n')
      .find(l => /error|fail|✖|×/i.test(l)) ?? `exit ${r.status}`;
  results.push(['FAIL', name, `${first.trim()} (log: ${log})`]);
}

const ok = results.every(([s]) => s !== 'FAIL');
if (args.has('--json')) {
  console.log(JSON.stringify({ gate: ok ? 'PASS' : 'FAIL', checks: results.map(([status, name, detail]) => ({ status, name, detail })) }));
} else {
  for (const r of results) console.log(r.join('|'));
  console.log(`GATE|${ok ? 'PASS' : 'FAIL'}`);
}
process.exit(ok ? 0 : 1);
