# Changelog

The version lives in `package.json`; `npm run build` writes it into the extension's manifest. While the version starts with 0, the middle number goes up for new features or printers and the last number for fixes only.

## 0.3.0 (in progress, not released)

- **Snapmaker U1 conversions use this project's own converter**, the one Creality printers use, with the presets of the installed Snapmaker Orca. Projects keep only the creator's changes, so Snapmaker Orca opens them without the "Customized Preset" warning. Projects already made for the U1 are still saved unchanged.
- **New setting: temperatures, fans and cooling** come from the printer's preset for the material (default) or from the creator's project.
- **Printer list next to the convert button**, to switch printers without opening the settings.
- **Fix:** the convert button no longer moves far down the page when a comment mentions "Bambu Studio" or "3MF".
- Messages name the slicer the file is for (Creality Print or Snapmaker Orca).
- Each conversion logs how long each stage took to the browser console.

## 0.2.0

- Snapmaker U1 support through the engine of MakerWorld to Snapmaker U1.
- Thai translation and the MakerWorld Converter name.
- Colours chosen by height are counted, and filaments are merged per plate.
