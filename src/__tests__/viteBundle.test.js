// The web build prunes Ember through the PostCSS pass in vite.config.js. The
// pass has its own unit tests; this one builds the app and checks that Vite
// actually runs it, the counterpart of obsidian/__tests__/bundle.test.js.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import postcss from 'postcss';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const out = mkdtempSync(path.join(tmpdir(), 'planr-web-'));
let css;

beforeAll(() => {
  const vite = path.join(path.dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin', 'vite.js');
  const build = spawnSync(process.execPath, [vite, 'build', '--outDir', out, '--emptyOutDir'], { encoding: 'utf8' });
  expect(build.status, build.stderr + build.stdout).toBe(0);
  const dir = path.join(out, 'assets');
  css = readdirSync(dir)
    .filter(f => f.endsWith('.css'))
    .map(f => readFileSync(path.join(dir, f), 'utf8'))
    .join('\n');
}, 120_000);

afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('web build', () => {
  it('carries the aliased Ember tokens and nothing else of Ember', () => {
    const props = new Set();
    postcss.parse(css).walkAtRules('layer', at => {
      if (at.params === 'ember') at.walkDecls(d => props.add(d.prop));
    });
    // The ten Ember tokens planr aliases (docs/design-tokens.md).
    expect([...props].sort()).toEqual(
      ['--fs-2xs', '--fs-base', '--fs-xs', '--gap', '--gap-lg', '--gap-md', '--gap-sm', '--gap-xl', '--gap-xs', '--on-accent'].sort(),
    );
  });
});
