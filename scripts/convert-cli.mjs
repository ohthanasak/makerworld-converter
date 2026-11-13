// Converts 3MF files from the command line with the same core the extension uses.
//
// Usage: node scripts/convert-cli.mjs [--printer sparkx-i7] [--nozzle 0.4] [--slots 4]
//                                     [--overflow stop|merge|keep] [--family generic|hyper]
//                                     [--out dir] file.3mf [...]
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const options = { overflow: 'stop', filamentFamily: 'generic', nozzle: '0.4' };
let outDir = join(root, 'out');
let printerId = 'sparkx-i7';
const files = [];
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--overflow') options.overflow = args[++i];
  else if (arg === '--family') options.filamentFamily = args[++i];
  else if (arg === '--filament-values') options.filamentValues = args[++i];
  else if (arg === '--nozzle') options.nozzle = args[++i];
  else if (arg === '--out') outDir = args[++i];
  else if (arg === '--printer') printerId = args[++i];
  else if (arg === '--slots') options.slots = Number(args[++i]);
  else files.push(arg);
}
if (files.length === 0) {
  console.error('usage: convert-cli.mjs [--printer id] [--nozzle 0.4] [--slots 4] [--overflow stop|merge|keep] [--family generic|hyper] [--out dir] file.3mf [...]');
  process.exit(2);
}

mkdirSync(outDir, { recursive: true });
const bundle = join(outDir, '.core.mjs');
await build({ entryPoints: [join(root, 'src/core/convert.ts')], bundle: true, format: 'esm', platform: 'node', outfile: bundle, logLevel: 'error' });
const { convert, outputFileName } = await import(pathToFileURL(bundle).href);
const printer = JSON.parse(readFileSync(join(root, 'src/assets/printers', printerId + '.json'), 'utf8'));

let failed = false;
for (const file of files) {
  console.log(`\n== ${basename(file)}`);
  try {
    const { data, report } = convert(new Uint8Array(readFileSync(file)), printer, options);
    const target = join(outDir, outputFileName(basename(file), printer.suffix));
    writeFileSync(target, data);
    console.log(`   ${report.source.printer} / ${report.source.process}`);
    console.log(`-> ${report.target.printer} / ${report.target.process} (${report.target.processReason.text})`);
    for (const f of report.filaments.target) console.log(`   slot ${f.slot}: ${f.preset} ${f.colour} (source ${f.sources.join(', ')})`);
    for (const a of report.applied) console.log(`   set ${a.key} = ${JSON.stringify(a.value)} (preset ${JSON.stringify(a.preset)})${a.note ? ` [${a.note.text}]` : ''}`);
    for (const s of report.skipped) console.log(`   skipped ${s.key}: ${s.reason.text}`);
    console.log(`   plates ${report.plates.count}, items moved ${report.plates.itemsMoved}, removed ${report.removedEntries.length} entries`);
    for (const w of report.warnings) console.log(`   ! ${w.text}`);
    console.log(`   wrote ${target}`);
  } catch (error) {
    failed = true;
    console.log(`   FAILED ${error.code ?? ''} ${error.message}`);
    if (error.details) console.log(`   ${JSON.stringify(error.details)}`);
  }
}
process.exit(failed ? 1 : 0);
