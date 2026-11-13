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
cpSync(join(root, 'src/assets/u1-machine.json'), join(out, 'assets/u1-machine.json'));
// Printer presets stay separate files, fetched for the one printer the user selected.
cpSync(join(root, 'src/assets/printers'), join(out, 'printers'), { recursive: true });

// The Snapmaker U1 engine is upstream's classic scripts, which share one global scope, so
// joining them in load order behaves the same as loading them one by one.
const u1 = join(root, 'vendor/makerworld-to-snapmaker-u1');
const u1Files = JSON.parse(readFileSync(join(root, 'scripts/u1-engine-files.json'), 'utf8'));
const u1Notice = '// Required Notice: Copyright thadius83 (https://github.com/thadius83)\n// See licenses/ for the terms of this file.\n';
writeFileSync(join(out, 'u1-engine.js'), u1Notice + u1Files.map((file) => readFileSync(join(u1, file), 'utf8').replace(/^﻿/, '')).join('\n;\n'));
cpSync(join(u1, 'assets/profiles'), join(out, 'assets/profiles'), { recursive: true });
// PolyForm requires that anyone who gets a copy also gets these terms and notices.
mkdirSync(join(out, 'licenses'));
for (const file of ['LICENSE', 'LICENSE-POLYFORM', 'THIRD_PARTY_NOTICES.md', 'UPSTREAM.md']) cpSync(join(u1, file), join(out, 'licenses', file));
console.log(`extension written to ${out}`);
