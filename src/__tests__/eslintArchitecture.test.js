// Proves that each layer rule of eslint.architecture.js fires, and that what is allowed stays allowed.
import { join } from 'node:path';
import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');
const eslint = new ESLint({ cwd: root });

/** The lines of `source`, linted as if it were the file `path`, that break a layer rule. */
async function violations(path, source) {
  const [result] = await eslint.lintText(source, { filePath: join(root, path) });
  return result.messages.filter(m => m.message.startsWith('Architecture:')).map(m => m.line);
}

beforeAll(async () => {
  await violations('src/utils/x.js', 'export {};\n');
}, 60_000);

describe('layer rules', () => {
  it('keeps src/utils at the bottom, for import, export-from and import()', async () => {
    expect(await violations('src/utils/x.js', "import a from '../components/shared/Tip.jsx';\n")).toEqual([1]);
    expect(await violations('src/utils/x.js', "export { a } from '../app/shell.js';\n")).toEqual([1]);
    expect(await violations('src/utils/x.js', "const m = import('../../App.jsx');\n")).toEqual([1]);
    expect(await violations('src/utils/x.js', "import { d } from './date.js';\nimport c from '../constants.js';\n")).toEqual([]);
  });

  it('catches a layer anywhere in a relative path', async () => {
    expect(await violations('src/components/views/V.jsx', "import M from '../../components/modals/NodeModal.jsx';\n")).toEqual([1]);
    expect(await violations('src/utils/x.js', "import C from '../../src/components/shared/Tooltip.jsx';\n")).toEqual([1]);
  });

  it('keeps views, modals and shared apart', async () => {
    expect(await violations('src/components/views/V.jsx', "import M from '../modals/NodeModal.jsx';\n")).toEqual([1]);
    expect(await violations('src/components/views/V.jsx', "import S from '../shared/Tooltip.jsx';\n")).toEqual([]);
    expect(await violations('src/components/modals/M.jsx', "import V from '../views/GanttView.jsx';\n")).toEqual([1]);
    expect(await violations('src/components/shared/S.jsx', "import V from '../views/GanttView.jsx';\n")).toEqual([1]);
    expect(await violations('src/components/shared/S.jsx', "import u from '../../utils/date.js';\n")).toEqual([]);
  });

  it('keeps src/app below the views, and the Obsidian host out of the components', async () => {
    expect(await violations('src/app/a.js', "import V from '../components/views/GanttView.jsx';\n")).toEqual([1]);
    expect(await violations('src/app/a.js', "import S from '../components/shared/Tooltip.jsx';\n")).toEqual([]);
    expect(await violations('obsidian/src/o.js', "import C from '../../src/components/app/TabBar.jsx';\n")).toEqual([1]);
    expect(await violations('obsidian/src/o.js', "import A from '../../src/App.jsx';\n")).toEqual([]);
  });

  it('matches whole folder names only', async () => {
    expect(
      await violations('src/components/views/V.jsx', "import X from '../shared/modalsKit/X.jsx';\nimport Y from './modals-old.jsx';\n"),
    ).toEqual([]);
    expect(await violations('src/utils/x.js', "import X from './applause/x.js';\n")).toEqual([]);
  });

  it('lets tests reach across layers', async () => {
    expect(await violations('src/utils/__tests__/t.test.js', "import A from '../../App.jsx';\n")).toEqual([]);
  });
});
