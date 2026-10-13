// Bundles the extension into dist/chrome, ready for "Load unpacked".
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'src/extension');
const out = join(root, 'dist/chrome');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  entryPoints: ['injected', 'content', 'background', 'options'].map((name) => join(source, `${name}.ts`)),
  outdir: out,
  bundle: true,
  format: 'iife',
  target: 'chrome111',
  legalComments: 'none',
  logLevel: 'info',
});

for (const file of ['manifest.json', 'options.html']) cpSync(join(source, file), join(out, file));
cpSync(join(source, 'assets'), join(out, 'assets'), { recursive: true });
// Printer presets stay separate files, fetched for the one printer the user selected.
cpSync(join(root, 'src/assets/printers'), join(out, 'printers'), { recursive: true });
console.log(`extension written to ${out}`);
