// The PostCSS pass that keeps only the Ember tokens planr reads
// (scripts/ember-tokens-only.mjs). What it must not do is lose a token that is
// used, or keep one that is not: an unused `--text-muted` on the app root would
// shadow the vault's own in the Obsidian plugin.
import { describe, it, expect } from 'vitest';
import postcss from 'postcss';
import emberTokensOnly from '../../scripts/ember-tokens-only.mjs';

const run = css => postcss([emberTokensOnly()]).process(css, { from: undefined }).css.replace(/\s+/g, ' ').trim();

describe('emberTokensOnly', () => {
  it('keeps a token another rule reads and drops the rest of the layer', () => {
    const out = run('@layer ember{:root{--gap-xs:4px;--text-muted:#aaa;color-scheme:dark}} :root{--s1:var(--gap-xs)}');
    expect(out).toContain('--gap-xs:4px');
    expect(out).not.toContain('--text-muted');
    expect(out).not.toContain('color-scheme');
    expect(out).toContain('--s1:var(--gap-xs)');
  });

  it('follows a token that reads another token', () => {
    const out = run('@layer ember{:root{--ring:0 0 0 2px var(--accent);--accent:#d97757;--bg:#000}} .x{box-shadow:var(--ring)}');
    expect(out).toContain('--ring');
    expect(out).toContain('--accent:#d97757');
    expect(out).not.toContain('--bg:');
  });

  it('keeps a themed value in every block that carries it, and drops empty blocks', () => {
    const out = run(
      "@layer ember{:root{--on-accent:#fff;--bg:#000}@media (prefers-color-scheme:light){:root:not([data-theme='dark']){--bg:#fff}}:root[data-theme='light']{--on-accent:#fff;--bg:#fff}} .x{color:var(--on-accent)}",
    );
    expect(out.match(/--on-accent/g)).toHaveLength(3); // two kept + the reader
    expect(out).not.toContain('@media');
    expect(out).not.toContain('--bg');
  });

  it('drops an Ember token whose name planr declares itself', () => {
    const out = run('@layer ember{:root{--bg:#1a1918;--gap-xs:4px}} :root{--bg:#141310;--s1:var(--gap-xs)} body{background:var(--bg)}');
    expect(out).not.toContain('#1a1918');
    expect(out).toContain('--bg:#141310');
  });

  it('removes the whole layer when nothing reads it, and leaves unlayered CSS alone', () => {
    const out = run('@layer ember{:root{--bg:#000}} :root{--bg:#141310;color-scheme:light}');
    expect(out).not.toContain('@layer');
    expect(out).toContain('--bg:#141310;color-scheme:light');
  });
});
