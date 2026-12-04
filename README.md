![Amby MakerWorld Converter](src/extension/assets/logo.png)

# Amby MakerWorld Converter

A browser extension that converts MakerWorld print profiles into Creality Print and Snapmaker Orca projects, right on the MakerWorld page. The converted file opens in the slicer as a native project for your printer, with the creator's settings carried over.

ส่วนขยายเบราว์เซอร์ที่แปลง print profile จาก MakerWorld เป็น project ของ Creality Print และ Snapmaker Orca ได้จากหน้า MakerWorld โดยตรง รองรับภาษาไทยและอังกฤษ

Everything runs in your browser. No file is uploaded anywhere.

> **Status: early.** Converted files have been opened in Creality Print 7.3 and test-printed on a SPARKX i7, and opened in Snapmaker Orca 2.4 and printed on a Snapmaker U1. The other printers pass the automated tests only. See [Known limits](#known-limits).

## Supported printers

| Printer | Bed (mm) | Nozzles | Tested |
|---|---|---|---|
| Snapmaker U1 | 270 x 270 x 270 | 0.2 / 0.4 / 0.6 / 0.8 | ✅ Printed |
| SPARKX i7 | 260 x 260 x 255 | 0.2 / 0.4 / 0.6 / 0.8 | ✅ Printed |
| SPARKX i8 | 260 x 260 x 255 | 0.4 | ⏳ Needs a tester |
| K2 | 260 x 260 x 260 | 0.2 / 0.4 / 0.6 / 0.8 | ⏳ Needs a tester |
| K2 Pro | 300 x 300 x 300 | 0.2 / 0.4 / 0.6 / 0.8 | ⏳ Needs a tester |
| K2 Plus | 350 x 350 x 350 | 0.2 / 0.4 / 0.6 / 0.8 | ⏳ Needs a tester |
| K2 SE | 220 x 215 x 245 | 0.4 | ⏳ Needs a tester |
| K3 | 260 x 260 x 260 | 0.4 | ⏳ Needs a tester |

**Printed** means a converted file was opened in its slicer and printed on that printer. **Needs a tester** means the printer passes the automated tests, but no converted file has been printed on it yet. If you own one, please try it and tell us how it went in an [issue](https://github.com/ohthanasak/makerworld-converter/issues/new/choose).

ทดสอบจริงแล้วกับ Snapmaker U1 และ SPARKX i7 เครื่องอื่นรอคนช่วยทดสอบ ถ้ามีเครื่องเหล่านี้ ช่วยลองแล้วเล่าผลใน [Issue](https://github.com/ohthanasak/makerworld-converter/issues/new/choose) ได้เลย

The Creality data comes from the system presets of Creality Print 7.3.3. The Snapmaker U1 uses the same converter, with the presets of Snapmaker Orca 2.4.2. A project already made for the U1 is saved as it is. The settings for slots, build plate, filament family and extra filaments apply to Creality printers only.

## How to use it

1. Open the extension's settings (it opens by itself after installing) and choose your printer, nozzle and build plate.
2. Open a model on MakerWorld and pick a print profile.
3. Press **Convert for &lt;your printer&gt;** under MakerWorld's own **Download 3MF** button. If asked, click **Download 3MF**; the file is converted instead of saved. The list next to the button switches to another printer without opening the settings.
4. Open the downloaded `…-<printer>.3mf` in Creality Print and check it before printing.

You need to be signed in to MakerWorld, as for any download there. A 3MF you already have can be converted on the settings page by dropping it in.

## What the conversion does

- **Printer and process:** selects your printer's preset whose layer height and profile name match the source, then re-applies the settings the creator changed.
- **Filaments:** uses your printer's own filament presets, chosen by material. Generic presets by default; Creality's Hyper series is an option.
- **Speeds:** a speed or acceleration the creator changed is never raised above your printer's preset.
- **Unused colours:** filaments a project declares but never prints with are dropped.
- **Too many colours:** counted per plate, since one plate is one print. If a single plate needs more filaments than you have slots, you choose: merge the closest colours, keep them all, or cancel.
- **Plates:** every plate is moved onto your printer's plate grid, keeping the arrangement the creator made.
- **Size:** parts are measured, and you are warned if one is taller than the printer or reaches beyond the bed.
- **Leftovers:** sliced G-code and other data made for the Bambu printer are removed.

## Install (from source)

Requires Node.js 20 or newer.

```bash
npm install
npm run build
```

Then in Chrome: `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select `dist/chrome`.

After pulling changes, run `npm run build` again and press **Reload** on the extension.

## Development

| Command | What it does |
|---|---|
| `npm test` | Runs the test suite |
| `npm run typecheck` | Type-checks core, extension and tests |
| `npm run build` | Bundles the extension into `dist/chrome` |
| `npm run convert -- [--printer k2-plus] file.3mf` | Converts files from the command line into `out/` |
| `npm run presets` | Regenerates `src/assets/` from a local Creality Print install |
| `npm run icons` | Regenerates icons and logo from `design/` |

Layout:

```
src/core/        the converter; no browser APIs, runs in Node and in the browser
src/extension/   the Chrome extension (MakerWorld button, settings page, translations)
src/assets/      generated: printer presets and the project template
scripts/         build, preset and icon generators, command-line converter
test/            unit tests and tests against real MakerWorld downloads
design/          source artwork for the logo and icon
```

`npm run presets` reads `C:/Program Files/Creality/Creality Print 7.3/resources/profiles/Creality` by default; pass another folder as the first argument. It also needs a project saved by Creality Print as the template, which is not in the repository (second argument).

Some tests use real MakerWorld downloads from a local `3mf-files/` folder. That folder is not in the repository, because the models belong to their creators; those tests are skipped without it.

`HANDOFF.md` describes the current state and what is left to do. `AGENTS.md` holds the rules for AI coding agents; `CLAUDE.md` points Claude Code at it.

## Known limits

- **Printing:** converted files have been test-printed on a SPARKX i7 and a Snapmaker U1 only.
- **Filaments on the U1** use Snapmaker's generic preset for their material, keeping the creator's temperatures and cooling. Flow limits are kept only up to that preset's limit, so prints can take longer than MakerWorld shows. Pressure advance and filament G-code are not carried over, because they belong to another printer.
- **Purge volumes** between colours are copied from the source project, where they were computed for a Bambu hotend. Recalculate them in Creality Print if colours bleed.
- **K3** has four nozzles. Single-colour projects open correctly; multi-colour projects are untested, and filaments are not spread over the nozzles.
- **Printers other than the SPARKX i7 and K3** pass the tests, but no converted file for them has been opened in Creality Print.
- **Materials without a preset** on your printer (for example PA or PC on some models) fall back to the printer's default filament, with a warning.
- **MakerWorld can change** its page or its download flow at any time, which can break the button. The settings page still converts files you download yourself.
- Chrome and Chromium browsers only.

## Bugs and ideas

Found a bug or want a feature? [Open an issue](https://github.com/ohthanasak/makerworld-converter/issues/new/choose); there is a form for each. English or Thai is fine. Please link the MakerWorld model rather than attaching its 3MF, which belongs to its creator. The settings page and the error panel link there too.

เจอปัญหาหรืออยากได้ฟีเจอร์ เปิด [Issue](https://github.com/ohthanasak/makerworld-converter/issues/new/choose) ได้เลย เขียนภาษาไทยหรืออังกฤษก็ได้

## Developer

<a href="https://ambside.com"><img src="design/ambside-logo.jpg" alt="Ambside" width="96" /></a>

Developed by [Ambside](https://ambside.com).

## Credits

The idea of converting MakerWorld profiles in the browser, and of capturing MakerWorld's own download instead of calling its API, comes from [MakerWorld to Snapmaker U1](https://github.com/Dragon2203/makerworld-to-snapmaker-u1) by Dragon2203.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the software and data this project includes.

## License

[GNU Affero General Public License v3.0](LICENSE). The presets in `src/assets/` are derived from Creality Print's and Snapmaker Orca's profiles, which are AGPL-3.0 as well; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Privacy

The extension collects no data; see [PRIVACY.md](PRIVACY.md). The Chrome Web Store listing text is in [docs/chrome-web-store.md](docs/chrome-web-store.md).

## Disclaimer

This project is not affiliated with Creality, Snapmaker, Bambu Lab or MakerWorld. Always review a converted project in the slicer before printing. You are responsible for what you send to your printer.
