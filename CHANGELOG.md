# Changelog

The version lives in `package.json`; `npm run build` writes it into the extension's manifest. While the version starts with 0, the middle number goes up for new features or printers and the last number for fixes only.

## 0.4.0 (in progress, not released)

- **Development tools upgraded** to Vitest 5, Vite 8 and esbuild 0.28, which clears every `npm audit` advisory. Building and testing now need Node.js 22.12 or newer. The extension itself is unchanged.

- **Report bugs and suggest features on GitHub:** links on the settings page and in the error panel open the project's issue forms.
- **New name: Amby MakerWorld Converter**, developed by Ambside, whose logo and link are at the bottom of the settings page.

- **The Snapmaker U1 is first in the printer lists.** A stored printer that is no longer offered falls back to the SPARKX i7, the default, as before.
- **Licensed under the GNU AGPL-3.0**, as the presets it ships require. Privacy policy in `PRIVACY.md`; Chrome Web Store listing text in `docs/chrome-web-store.md`.

## 0.3.1 (5 December 2026)

- **Snapmaker U1 presets from Snapmaker Orca 2.4.2** (profiles 02.03.09.00): filaments use the presets made for the chosen nozzle, such as "Generic PLA @U1 0.4 nozzle", and the machine G-code and process values are the new ones.
- **Creality presets from Creality Print 7.3.3** (profiles V3.19.0), with a template saved by 7.3.3. Among the changes: some filaments' plate temperatures, the K3's retraction and speeds, and settings 7.3.3 added.
- **Fix:** with a template saved with several filaments, U1 projects with fewer colours than toolheads were no longer padded to four, which brings back Snapmaker Orca's "Customized Preset" dialog.
- **Fix:** the copy of the filament colours that Snapmaker Orca 2.4.2 keeps (`filament_multi_colors`) now holds the project's colours instead of the template's.

## 0.3.0 (5 December 2026)

- **Snapmaker U1 conversions use this project's own converter**, the one Creality printers use, with the presets of the installed Snapmaker Orca. Projects keep only the creator's changes, so Snapmaker Orca opens them without the "Customized Preset" warning. Projects already made for the U1 are still saved unchanged.
- **New setting: temperatures, fans and cooling** come from the printer's preset for the material (default) or from the creator's project.
- **Printer list next to the convert button**, to switch printers without opening the settings.
- **Fix:** the convert button no longer moves far down the page when a comment mentions "Bambu Studio" or "3MF".
- **Fix:** settings that Bambu Studio spells differently are translated, so the slicer no longer replaces them with its default (Snapmaker Orca listed them in a dialog when the project opened): organic tree supports, fuzzy skin "Disabled", "Partial" vertical shell thickness, and the global monotonic line, 2D lattice and spiral ironing patterns. For Creality Print, Bambu's zig-zag, cross zag and locked zag infills become Rectilinear.
- **Fix:** the result panel closes when MakerWorld moves to another model, instead of staying until the page is reloaded.
- **The earlier Snapmaker U1 engine is removed**, with its presets and licence files, so the extension is smaller and contains no PolyForm Noncommercial code.
- Messages name the slicer the file is for (Creality Print or Snapmaker Orca).
- Each conversion logs how long each stage took to the browser console.

## 0.2.0

- Snapmaker U1 support through the engine of MakerWorld to Snapmaker U1.
- Thai translation and the MakerWorld Converter name.
- Colours chosen by height are counted, and filaments are merged per plate.
