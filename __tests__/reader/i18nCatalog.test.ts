import ts from 'typescript';

declare const require: (name: string) => {
  readdirSync: (path: string, options?: { withFileTypes: true }) => { name: string; isDirectory: () => boolean }[];
  readFileSync: (path: string, encoding: string) => string;
  existsSync: (path: string) => boolean;
};
declare const __dirname: string;

const fs = require('fs');
const join = (...parts: string[]) => parts.join('/').replace(/\/+/g, '/');
const relative = (from: string, to: string) => to.slice(from.length + 1);

/**
 * The reader app's interface is written in English and translated to Vietnamese in src/reader/i18n/vi.
 * These checks keep the two in step: every text passed to t(), tn() or msg() has a Vietnamese entry, every
 * entry is still used, and no Vietnamese is left in the code. A string that has to stay Vietnamese (a word
 * matched on a Vietnamese site, a language's own name) carries an `i18n-ignore` comment on its line or the
 * line above.
 */

const ROOT = join(__dirname, '..', '..', 'src/reader');
const VI_DIR = join(ROOT, 'i18n/vi');
const ADDONS_DIR = join(__dirname, '..', '..', 'addons');
/** Bundled addon code, generated from addons/: its strings are site parsing, not interface text. */
const SKIP = new Set([join(ROOT, 'addons/builtin.generated.ts')]);

/** Every Vietnamese letter with a mark. Other languages' accents (é in café) may match too; mark those i18n-ignore. */
const VIETNAMESE =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]/;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      return full === join(ROOT, 'i18n') ? [] : sourceFiles(full);
    }
    return /\.tsx?$/.test(entry.name) && !SKIP.has(full) ? [full] : [];
  });
}

type Found = { file: string; line: number; text: string };

function literalText(node: ts.Node | undefined): string | undefined {
  if (node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))) {
    return node.text;
  }
  return undefined;
}

function scan() {
  const keys: Found[] = [];
  const leftovers: Found[] = [];
  for (const file of sourceFiles(ROOT)) {
    const code = fs.readFileSync(file, 'utf8');
    const lines = code.split('\n');
    const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const rel = relative(ROOT, file);
    const lineOf = (node: ts.Node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line;
    const ignored = (line: number) => /i18n-ignore/.test(lines[line] ?? '') || /i18n-ignore/.test(lines[line - 1] ?? '');
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const name = node.expression.text;
        const args = name === 'tn' ? node.arguments.slice(1, 3) : name === 't' || name === 'msg' ? node.arguments.slice(0, 1) : [];
        for (const arg of args) {
          const text = literalText(arg);
          if (text !== undefined) {
            keys.push({ file: rel, line: lineOf(arg) + 1, text });
          }
        }
      }
      const isText =
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node) ||
        ts.isJsxText(node);
      if (isText && VIETNAMESE.test(node.getText(source))) {
        const line = lineOf(node);
        if (!ignored(line)) {
          leftovers.push({ file: rel, line: line + 1, text: node.getText(source).trim().slice(0, 80) });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { keys, leftovers };
}

function catalogFiles(): Record<string, Record<string, string>> {
  return Object.fromEntries(
    fs
      .readdirSync(VI_DIR, { withFileTypes: true })
      .map(entry => entry.name)
      .filter(name => name.endsWith('.json'))
      .map(name => [name, JSON.parse(fs.readFileSync(join(VI_DIR, name), 'utf8')) as Record<string, string>]),
  );
}

/** Built-in addon descriptions (`desc` in info.json) are shown through t(), so they count as used keys. */
function addonDescriptions(): string[] {
  return fs
    .readdirSync(ADDONS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(join(ADDONS_DIR, entry.name, 'info.json')))
    .map(entry => JSON.parse(fs.readFileSync(join(ADDONS_DIR, entry.name, 'info.json'), 'utf8')) as { desc?: string; description?: string })
    .map(info => info.desc ?? info.description)
    .filter((text): text is string => !!text);
}

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');

const { keys, leftovers } = scan();
const files = catalogFiles();
const catalog: Record<string, string> = Object.assign({}, ...Object.values(files));

describe('reader i18n catalog', () => {
  it('has a Vietnamese entry for every interface text', () => {
    const missing = keys.filter(k => !Object.prototype.hasOwnProperty.call(catalog, k.text)).map(k => `${k.file}:${k.line} ${JSON.stringify(k.text)}`);
    expect([...new Set(missing)]).toEqual([]);
  });

  it('has no entry the code no longer uses', () => {
    const used = new Set([...keys.map(k => k.text), ...addonDescriptions()]);
    const unused = Object.entries(files).flatMap(([name, table]) => Object.keys(table).filter(key => !used.has(key)).map(key => `${name} ${JSON.stringify(key)}`));
    expect(unused).toEqual([]);
  });

  it('gives one translation to each English text across the files', () => {
    const seen = new Map<string, { file: string; value: string }>();
    const clashes: string[] = [];
    for (const [name, table] of Object.entries(files)) {
      for (const [key, value] of Object.entries(table)) {
        const before = seen.get(key);
        if (before && before.value !== value) {
          clashes.push(`${JSON.stringify(key)}: ${before.file} ${JSON.stringify(before.value)} / ${name} ${JSON.stringify(value)}`);
        }
        seen.set(key, { file: name, value });
      }
    }
    expect(clashes).toEqual([]);
  });

  it('keeps the same {placeholders} in each translation', () => {
    const wrong = Object.entries(catalog)
      .filter(([key, value]) => placeholders(key.replace(/\|[^|]*$/, '')) !== placeholders(value))
      .map(([key, value]) => `${JSON.stringify(key)} -> ${JSON.stringify(value)}`);
    expect(wrong).toEqual([]);
  });

  it('writes the interface in English, not Vietnamese', () => {
    expect(leftovers.map(l => `${l.file}:${l.line} ${l.text}`)).toEqual([]);
  });

  it('writes English keys and Vietnamese translations', () => {
    const wrong = Object.entries(catalog)
      .filter(([key]) => VIETNAMESE.test(key))
      .map(([key]) => JSON.stringify(key));
    expect(wrong).toEqual([]);
  });
});
