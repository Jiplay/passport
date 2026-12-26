/**
 * npm run build — writes dist/passeport-lecture.js, the whole component in one ES module that a
 * <script type="module"> tag, a bundler or a CDN can load alone. No dependency: the three source
 * files are joined in order, their imports between each other dropped.
 *
 * node scripts/build.js --check   fails if dist/ is not what the sources give (used by npm test).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const read = (/** @type {string} */ f) => readFileSync(new URL(`src/${f}`, root), 'utf8');

/** Drops `import … from './x.js';` and `export … from './x.js';` between our own files. */
const local = (/** @type {string} */ code) =>
  code
    .replace(/^import\s*\{[^}]*\}\s*from\s*'\.\/[\w-]+\.js';\n/gm, '')
    .replace(/^export\s*(\*|\{[^}]*\})\s*from\s*'\.\/[\w-]+\.js';\n/gm, '')
    .replace(/^export \{ PasseportLecture \};\n/m, '')
    .replace(/^\/\/ @ts-check\n/m, '');

const out = `// passeport-lecture ${pkg.version} — ${pkg.description}
// Built from src/ by scripts/build.js; edit the sources, not this file.
${local(read('regles.js'))}
${local(read('passeport-lecture.js'))}
${local(read('index.js')).replace(/^\/\*\*[\s\S]*?\*\/\n/, '')}`;

const target = new URL('dist/passeport-lecture.js', root);
if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(target, 'utf8');
  } catch {}
  if (current !== out) {
    console.error('dist/passeport-lecture.js is out of date: run npm run build');
    process.exit(1);
  }
} else {
  mkdirSync(new URL('dist/', root), { recursive: true });
  writeFileSync(target, out);
  console.log(`dist/passeport-lecture.js · ${(out.length / 1024).toFixed(1)} Ko`);
}
