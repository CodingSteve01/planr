// Ratchet for docs/design-tokens.md ("one source per truth" — docs/principles.md
// "Design language"). Every colour, spacing and type size should eventually come
// from src/App.css's token system instead of being re-typed as a literal in JSX.
// This test doesn't try to forbid literals outright (some are legitimately out
// of scope — decorative team/demo palettes, alpha-tinted overlays, genuinely
// ambiguous colours tracked in docs/design-tokens.md § "Not yet mapped") but it
// stops the count from silently growing. Lower MAX_LITERALS as you migrate more;
// never raise it without migrating an equal or larger number elsewhere first.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { createRequire } from 'module';

const ROOT = join(__dirname, '..', '..');
const COMPONENTS_DIR = join(ROOT, 'src', 'components');
const APP_JSX = join(ROOT, 'src', 'App.jsx');
const APP_CSS = join(ROOT, 'src', 'App.css');
const EMBER_TOKENS = createRequire(import.meta.url).resolve('@codingsteve01/ember/css/tokens.css');

// hex literal (#abc, #aabbcc, #aabbccdd, ...) or rgb(/rgba( function call.
const LITERAL_RE = /#[0-9a-f]{3,8}\b|rgba?\(/gi;

function listJsxFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...listJsxFiles(full));
    else if (entry.endsWith('.jsx')) out.push(full);
  }
  return out;
}

function countLiterals(file) {
  const src = readFileSync(file, 'utf8');
  const matches = src.match(LITERAL_RE);
  return matches ? matches.length : 0;
}

describe('design token ratchet', () => {
  it('does not introduce new hex/rgb(a) colour literals in components or App.jsx', () => {
    // lower this as you migrate; never raise it
    const MAX_LITERALS = 258;
    const files = [APP_JSX, ...listJsxFiles(COMPONENTS_DIR)];
    const total = files.reduce((sum, f) => sum + countLiterals(f), 0);
    expect(total).toBeLessThanOrEqual(MAX_LITERALS);
  });

  it('defines the full token system in App.css', () => {
    const css = readFileSync(APP_CSS, 'utf8');
    const root = css.slice(0, css.indexOf(':root[data-theme="light"]'));
    const light = css.slice(css.indexOf(':root[data-theme="light"]'));

    // Spacing + type scale: theme-invariant, defined once in :root.
    for (const tok of ['--s1', '--s2', '--s3', '--s4', '--s5', '--s6']) {
      expect(root).toContain(`${tok}:`);
    }
    for (const tok of ['--t10', '--t11', '--t12', '--t14', '--t20']) {
      expect(root).toContain(`${tok}:`);
    }

    // Surfaces: defined once in :root, mapped onto --bg/--bg2/--bg3 which the
    // light block already overrides — so they resolve correctly in both
    // palettes without being redeclared there.
    expect(root).toContain('--surf0:');
    expect(root).toContain('--surf1:');
    expect(root).toContain('--surf2:');

    // Accent: pre-existing, must still be defined in both palettes.
    expect(root).toContain('--ac:');
    expect(light).toContain('--ac:');

    // State tokens: real per-theme values, so defined in both palettes, plus
    // the back-compat aliases that keep --gr/--am/--re working.
    for (const tok of ['--st-done', '--st-wip', '--st-open', '--st-risk', '--st-archived']) {
      expect(root).toContain(`${tok}:`);
      expect(light).toContain(`${tok}:`);
    }
    for (const alias of ['--gr:var(--st-done)', '--am:var(--st-wip)', '--re:var(--st-risk)']) {
      expect(root).toContain(alias);
      expect(light).toContain(alias);
    }
  });
});

// The alias layer onto Ember (docs/design-tokens.md § "Ember alias layer").
// Planr keeps its own token names; where Ember carries the SAME value the name
// is an alias (`--s1: var(--gap-xs)`), everywhere else it stays a literal, so
// the look cannot move. `WAS` is the value the token had before it became an
// alias: if a new Ember release changes one, this fails instead of the UI.
const ALIASES = {
  '--s1': { ember: '--gap-xs', was: '4px' },
  '--s2': { ember: '--gap-sm', was: '8px' },
  '--s3': { ember: '--gap', was: '12px' },
  '--s4': { ember: '--gap-md', was: '16px' },
  '--s5': { ember: '--gap-lg', was: '24px' },
  '--s6': { ember: '--gap-xl', was: '32px' },
  '--t11': { ember: '--fs-2xs', was: '11px' },
  '--t12': { ember: '--fs-xs', was: '12px' },
  '--t14': { ember: '--fs-base', was: '14px' },
  '--on-ac': { ember: '--on-accent', was: '#fff', themed: true },
};
// Planr tokens with an Ember counterpart whose value differs. They stay
// literal; the test keeps the list honest (it fails when Ember converges, so
// the token can become an alias, and when a planr token loses its Ember twin).
const DEVIATIONS = {
  '--bg': '--bg',
  '--bg2': '--bg-card',
  '--bg3': '--bg-elev',
  '--b': '--border',
  '--b2': '--border-strong',
  '--tx': '--text',
  '--tx2': '--text-muted',
  '--tx3': '--text-light',
  '--ac': '--accent',
  '--ac2': '--accent-hover',
  '--st-done': '--success',
  '--st-wip': '--warning',
  '--st-risk': '--error',
  '--r': '--r',
  '--r2': '--r-card',
  '--font': '--font-sans',
  '--mono': '--font-mono',
  '--font-display': '--font-serif',
  '--sh': '--shadow',
  '--z-overlay': '--z-overlay',
};

function decl(block, name) {
  const m = block.match(new RegExp(`(?:^|[;{\\s])${name.replace(/[-]/g, '\\-')}\\s*:\\s*([^;]+);`));
  return m ? m[1].trim().toLowerCase() : null;
}
// Hex colours compare by value, not by spelling (#fff == #ffffff).
const norm = v => v.replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/, '#$1$1$2$2$3$3');

describe('Ember alias layer', () => {
  const css = readFileSync(APP_CSS, 'utf8');
  const lightAt = css.indexOf(':root[data-theme="light"]');
  const root = css.slice(0, lightAt);
  const light = css.slice(lightAt, css.indexOf('}', lightAt));
  const ember = readFileSync(EMBER_TOKENS, 'utf8');
  const emberDark = ember.slice(0, ember.indexOf('@media'));
  const emberLight = ember.slice(ember.indexOf(":root[data-theme='light']"));

  it('imports the Ember tokens into a cascade layer, before every planr rule', () => {
    // A layer loses against every unlayered rule, whatever the specificity, so
    // Ember's own --bg/--r/--z-overlay and its prefers-color-scheme block can
    // never win over planr's palette.
    const first = css.replace(/\/\*[\s\S]*?\*\//g, '').trimStart();
    expect(first.startsWith("@import '@codingsteve01/ember/css/tokens.css' layer(ember);")).toBe(true);
  });

  it('is a build-time dependency only, so the Obsidian plugin gains no runtime one', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    expect(pkg.devDependencies['@codingsteve01/ember']).toMatch(/^\^?1\.8\./);
    expect(pkg.dependencies?.['@codingsteve01/ember']).toBeUndefined();
  });

  for (const [tok, { ember: target, was, themed }] of Object.entries(ALIASES)) {
    it(`${tok} is var(${target}) and resolves to the value it had before (${was})`, () => {
      expect(decl(root, tok)).toBe(`var(${target})`);
      if (themed) expect(decl(light, tok)).toBe(`var(${target})`);
      expect(norm(decl(emberDark, target))).toBe(norm(was));
      if (themed) expect(norm(decl(emberLight, target))).toBe(norm(was));
    });
  }

  for (const [tok, target] of Object.entries(DEVIATIONS)) {
    it(`${tok} stays literal: Ember's ${target} has another value`, () => {
      const own = decl(root, tok);
      expect(own).not.toMatch(/^var\(--(gap|fs|on-accent)/);
      expect(own).not.toBe(`var(${target})`);
      const theirs = decl(emberDark, target);
      expect(theirs, `${target} missing in Ember`).not.toBeNull();
      expect(norm(theirs)).not.toBe(norm(own));
    });
  }
});
