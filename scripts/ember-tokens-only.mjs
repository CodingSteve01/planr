// Ember's token file carries ~100 custom properties and a `color-scheme`;
// planr aliases a handful (src/App.css, docs/design-tokens.md § "Ember alias
// layer"). This PostCSS plugin keeps, inside the `ember` cascade layer, only
// the custom properties that something else in the stylesheet reads through
// `var(--…)` (and what those read in turn) and drops the rest.
//
// Why bother: a custom property on the app's root is inherited by everything
// below it. In the browser that costs a few kilobytes. In the Obsidian plugin
// it would shadow the vault's own variables for every element inside the view
// (Ember's `--text-muted` against the theme's), and Ember's `color-scheme`
// would override the vault's. What the plugin gets is exactly the tokens
// planr uses, nothing that can leak.
//
// Used by vite.config.js (web build) and obsidian/esbuild.config.mjs (plugin).

const LAYER = 'ember';
const REFERENCE = /var\(\s*(--[\w-]+)/g;

const inLayer = node => {
  for (let p = node.parent; p; p = p.parent) if (p.type === 'atrule' && p.name === 'layer' && p.params === LAYER) return true;
  return false;
};

export default function emberTokensOnly() {
  return {
    postcssPlugin: 'planr-ember-tokens-only',
    OnceExit(root) {
      const used = new Set();
      const own = new Set(); // declared by planr itself, outside the layer
      const read = decl => {
        for (const m of decl.value.matchAll(REFERENCE)) used.add(m[1]);
      };

      root.walkDecls(decl => {
        if (inLayer(decl)) return;
        read(decl);
        if (decl.prop.startsWith('--')) own.add(decl.prop);
      });
      // Ember tokens that read other Ember tokens (`--ring` reads `--accent`).
      for (let size = -1; size !== used.size;) {
        size = used.size;
        root.walkDecls(decl => {
          if (inLayer(decl) && used.has(decl.prop) && !own.has(decl.prop)) read(decl);
        });
      }

      root.walkDecls(decl => {
        // Unused, or a name planr declares itself (--bg, --r, --z-overlay): the
        // unlayered declaration wins there anyway, Ember's copy is dead weight.
        if (inLayer(decl) && (!used.has(decl.prop) || own.has(decl.prop))) decl.remove();
      });
      // A rule or at-rule inside the layer that lost all its content goes too.
      const empty = node => node.nodes && node.nodes.length === 0;
      for (let again = true; again;) {
        again = false;
        root.walk(node => {
          if (node.type !== 'decl' && inLayer(node) && empty(node)) {
            node.remove();
            again = true;
          }
        });
      }
      root.walkAtRules('layer', at => {
        if (at.params === LAYER && empty(at)) at.remove();
      });
    },
  };
}
emberTokensOnly.postcss = true;
