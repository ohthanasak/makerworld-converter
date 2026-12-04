// Bundles the extension into dist/chrome, ready for "Load unpacked".
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

// package.json holds the one version number; Chrome reads it from the manifest.
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const { manifest_version, name, ...rest } = JSON.parse(readFileSync(join(source, 'manifest.json'), 'utf8'));
writeFileSync(join(out, 'manifest.json'), `${JSON.stringify({ manifest_version, name, version, ...rest }, null, 2)}\n`);
cpSync(join(source, 'options.html'), join(out, 'options.html'));
cpSync(join(source, 'assets'), join(out, 'assets'), { recursive: true });
cpSync(join(source, '_locales'), join(out, '_locales'), { recursive: true });
// Printer presets stay separate files, fetched for the one printer the user selected.
cpSync(join(root, 'src/assets/printers'), join(out, 'printers'), { recursive: true });

console.log(`extension written to ${out}`);
