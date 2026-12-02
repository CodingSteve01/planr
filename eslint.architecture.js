// The layer rules (docs/architecture.md, "Layers"): which folder may import
// which. They are lint rules on the syntax tree, so `import`, `export … from`
// and `import()` are all caught. Messages start with "Architecture:".
// Existing violations sit in eslint-suppressions.json like every other rule.
//
//   src/utils            imports nothing above it (no components, app, App, main, i18n)
//   src/app              no views, modals or app components, no App, no main
//   components/shared    no views, modals or app components, no src/app, no App
//   components/modals    no views, no app components, no src/app, no App
//   components/views     no modals, no app components, no src/app, no App
//   obsidian/src         no components, no src/app (it goes through App)
// A folder name anywhere in a relative path, so '../../components/modals/X' is caught as well as '../modals/X'.
const seg = names => `^\\.\\.?/(.*/)?(${names})(/|$)`;
// These are the only `no-restricted-syntax` rules for these folders: a later block for the same files would replace them (flat config).
const rule = (name, files, pattern, message) => ({
  name: `architecture/${name}`,
  files,
  // Tests may reach across layers: they test the seams.
  ignores: ['**/__tests__/**'],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector: `:matches(ImportDeclaration, ExportAllDeclaration, ExportNamedDeclaration, ImportExpression)[source.value=/${pattern.replaceAll('/', '\\/')}/]`,
        message: `Architecture: ${message}`,
      },
    ],
  },
});

const APP = 'App(\\.jsx)?|main(\\.jsx)?';

export const architecture = [
  rule(
    'utils',
    ['src/utils/**/*.{js,jsx}'],
    seg(`components|app|i18n(\\.jsx)?|${APP}`),
    'src/utils is the bottom layer and imports nothing from components, app, i18n or App',
  ),
  rule(
    'app',
    ['src/app/**/*.{js,jsx}'],
    `components/(views|modals|app)(/|$)|${seg(APP)}`,
    'src/app does not import views, modals, app components or App',
  ),
  rule(
    'shared',
    ['src/components/shared/**/*.{js,jsx}'],
    seg(`views|modals|app|${APP}`),
    'components/shared does not import views, modals, app components, src/app or App',
  ),
  rule(
    'modals',
    ['src/components/modals/**/*.{js,jsx}'],
    seg(`views|app|${APP}`),
    'components/modals does not import views, app components, src/app or App',
  ),
  rule(
    'views',
    ['src/components/views/**/*.{js,jsx}'],
    seg(`modals|app|${APP}`),
    'components/views does not import modals, app components, src/app or App',
  ),
  rule(
    'obsidian',
    ['obsidian/src/**/*.{js,jsx,mjs}'],
    `src/(components|app)(/|$)`,
    'the Obsidian host goes through App and utils, not components or src/app',
  ),
];
