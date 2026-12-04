# Chrome Web Store listing

Text to paste into the Chrome Web Store developer dashboard. Keep it in step with the extension: the listing must not claim more than `HANDOFF.md` records as verified.

## Store listing

**Name** (from the manifest): Amby MakerWorld Converter

**Summary** (132 characters at most; the manifest's `description`):

> Convert MakerWorld print profiles into Creality Print and Snapmaker Orca projects, right in your browser.

**Developer:** Ambside, https://ambside.com (set the publisher name and website in the developer account; the team logo is `design/ambside-logo.jpg`).

**Support URL:** `https://github.com/ohthanasak/makerworld-converter/issues` (bug and feature forms).

**Category:** Tools (Productivity)

**Language:** English, with Thai as a second language.

### Description (English)

```
Convert MakerWorld print profiles into native Creality Print and Snapmaker Orca projects, straight from the model page.

MakerWorld profiles are made for Bambu Studio. Opened in another slicer, they lose filament settings and get the wrong printer. This extension adds a convert button under MakerWorld's Download bar: press it, and you get a project for your own printer, with the creator's print settings carried over.

What it does
• Converts to a native project for your printer, so the slicer opens it without converting it again.
• Keeps the settings the creator changed (walls, infill, supports, speeds within your printer's limits) on top of your printer's own presets.
• Matches each filament to your printer's preset for the same material, and keeps the creator's colours.
• Keeps multi-plate projects on separate plates.
• When a plate needs more colours than your printer holds, asks whether to merge similar colours.
• Also converts 3MF files you already downloaded, from the settings page.
• English and Thai.

Printers
• Snapmaker Orca 2.4: Snapmaker U1
• Creality Print 7.3: SPARKX i7, SPARKX i8, K2, K2 Pro, K2 Plus, K2 SE, K3
Converted files have been checked in the slicer and printed on the Snapmaker U1 and the SPARKX i7. The other Creality printers pass the automated tests, but no converted file for them has been checked in Creality Print yet; feedback is welcome.

Privacy
Everything happens in your browser. The extension sends no data anywhere, has no account, and contains no analytics. Your settings stay in Chrome.

Please review every converted project in your slicer before printing. Purge volumes between colours come from the creator's Bambu project and may need adjusting.

Found a bug or have an idea? Open an issue on GitHub: https://github.com/ohthanasak/makerworld-converter/issues — the settings page links there too.

Open source under the GNU AGPL-3.0. Not affiliated with MakerWorld, Bambu Lab, Creality or Snapmaker; their names are used only to say which files and printers the extension works with.
```

### คำอธิบาย (ภาษาไทย)

```
แปลง print profile จาก MakerWorld เป็น project ของ Creality Print และ Snapmaker Orca ได้จากหน้าโมเดลโดยตรง

profile บน MakerWorld ทำมาสำหรับ Bambu Studio ถ้าเปิดในโปรแกรมอื่น ค่าของเส้นพลาสติกจะหายและเครื่องจะผิด ส่วนขยายนี้เพิ่มปุ่มแปลงไว้ใต้แถบ Download ของ MakerWorld กดแล้วจะได้ project สำหรับเครื่องของคุณ พร้อมค่าที่ผู้สร้างตั้งไว้

ทำอะไรได้บ้าง
• แปลงเป็น project ของเครื่องคุณโดยตรง โปรแกรมเปิดได้เลยโดยไม่ต้องแปลงซ้ำ
• คงค่าที่ผู้สร้างแก้ไว้ (ผนัง, infill, support, ความเร็วในขอบเขตของเครื่องคุณ) บน preset ของเครื่องคุณ
• จับคู่เส้นพลาสติกกับ preset ของเครื่องคุณที่เป็นวัสดุเดียวกัน และคงสีของผู้สร้างไว้
• งานหลาย plate ยังแยก plate เหมือนเดิม
• ถ้า plate ไหนใช้สีเกินจำนวนช่องของเครื่อง จะถามว่าจะรวมสีที่ใกล้กันหรือไม่
• แปลงไฟล์ 3MF ที่ดาวน์โหลดไว้แล้วได้จากหน้าตั้งค่า
• ภาษาไทยและอังกฤษ

เครื่องที่รองรับ
• Snapmaker Orca 2.4: Snapmaker U1
• Creality Print 7.3: SPARKX i7, SPARKX i8, K2, K2 Pro, K2 Plus, K2 SE, K3
ไฟล์ที่แปลงแล้วผ่านการตรวจในโปรแกรม slicer และพิมพ์จริงกับ Snapmaker U1 และ SPARKX i7 แล้ว เครื่อง Creality รุ่นอื่นผ่านการทดสอบอัตโนมัติ แต่ยังไม่มีใครตรวจไฟล์ที่แปลงใน Creality Print ยินดีรับคำติชม

ความเป็นส่วนตัว
ทุกอย่างทำงานในเบราว์เซอร์ ส่วนขยายไม่ส่งข้อมูลไปที่ไหน ไม่มีบัญชีผู้ใช้ และไม่มีระบบเก็บสถิติ การตั้งค่าอยู่ใน Chrome ของคุณ

กรุณาตรวจ project ที่แปลงแล้วในโปรแกรม slicer ทุกครั้งก่อนพิมพ์ ปริมาณ purge ระหว่างสีมาจาก project ของ Bambu และอาจต้องปรับ

เจอปัญหาหรืออยากได้ฟีเจอร์ แจ้งได้ที่ GitHub Issues: https://github.com/ohthanasak/makerworld-converter/issues (มีลิงก์ในหน้าตั้งค่าด้วย)

เป็นโอเพนซอร์สภายใต้ GNU AGPL-3.0 ไม่ได้เกี่ยวข้องกับ MakerWorld, Bambu Lab, Creality หรือ Snapmaker ชื่อเหล่านี้ใช้เพื่อบอกว่าส่วนขยายใช้กับไฟล์และเครื่องใดเท่านั้น
```

### Images (to be made by the owner)

- **Screenshots**, 1280×800 or 640×400, PNG or JPEG, at least one and up to five. Suggested:
  1. A MakerWorld model page with the convert button under the Download bar.
  2. The result panel after a conversion.
  3. The converted project open in Creality Print.
  4. The settings page.
  5. A converted Snapmaker U1 project open in Snapmaker Orca.
- **Small promo tile**, 440×280. The logo in `design/logo-source.png` on a plain background.
- **Store icon**, 128×128: `src/extension/assets/icon128.png`.

Screenshots must come from a signed-in MakerWorld page and must not show other people's private information. Models shown belong to their creators; prefer your own model or one whose page shows it may be shared.

## Privacy practices tab

**Single purpose:**

> Convert 3MF print profiles that the user downloads from MakerWorld into projects for Creality Print and Snapmaker Orca, inside the browser.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `downloads` | Saves the converted 3MF project to the user's computer when they press the convert button or convert a file on the settings page. |
| `storage` | Remembers the user's printer, nozzle, build plate, filament and language choices. Nothing else is stored. |
| Host access to `makerworld.com` and `makerworld.com.cn` | Shows the convert button on MakerWorld model pages and takes a copy of the 3MF file that MakerWorld downloads when the user presses it. The extension runs on no other site. |
| Content script in the page's main world (`injected.js`) | MakerWorld fetches the 3MF from within its own page script. Only a script in the page's world can see that response, so this small script copies it and hands it to the extension. It copies a response only while a conversion the user started is waiting for its file; every other request passes through untouched, and nothing is sent anywhere. |
| Remote code | None. All code is in the package; no script is loaded from the internet. |

**Data usage:** tick none of the data types. Certify that the extension does not sell data, does not use or transfer it for purposes unrelated to its single purpose, and does not use it for creditworthiness or lending.

**Privacy policy URL:** `https://github.com/ohthanasak/makerworld-converter/blob/main/PRIVACY.md` (works once the repository is public).

## Before each submission

1. Raise the version in `package.json` and update `CHANGELOG.md`.
2. `npm run typecheck`, `npm test`, `npm run build`.
3. Zip the contents of `dist/chrome` (the files themselves, not the folder) and upload the zip.
4. Check that this listing still matches what the extension does and what has been verified.
