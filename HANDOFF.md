# Handoff

สถานะของ Amby MakerWorld Converter ณ วันที่ 5 ธันวาคม 2026 (เวอร์ชัน 0.4.0 ระหว่างทำ ดู `CHANGELOG.md`) สำหรับคนที่มารับงานต่อ ทั้งเจ้าของโปรเจกต์และผู้ช่วย AI กฎการแก้โค้ดอยู่ใน `AGENTS.md`

## โปรเจกต์นี้คืออะไร

Chrome extension ที่แปลง print profile จาก MakerWorld (3MF ของ Bambu Studio) เป็น project ของ Snapmaker Orca สำหรับ Snapmaker U1 และเป็น project ของ Creality Print สำหรับ SPARKX i7, SPARKX i8, K2, K2 Pro, K2 Plus, K2 SE และ K3 ทุกเครื่องใช้ตัวแปลงเดียวกันใน `src/core` กับ preset ของโปรแกรมที่ติดตั้งในเครื่อง

- เจ้าของใช้ Snapmaker U1 กับ Snapmaker Orca 2.4.2 และ SPARKX i7 กับ Creality Print 7.3.3
- ผู้พัฒนาคือ Ambside (ambside.com)
- repo เปิดเป็น public ภายใต้ AGPL-3.0 ที่ `ohthanasak/makerworld-converter` และกำลังเตรียมส่งขึ้น Chrome Web Store

## ตรวจแล้วว่าใช้ได้

**Snapmaker U1** (Snapmaker Orca 2.4.2)
- พิมพ์จริงแล้ว 2 งาน คือ bladeholder-hex สีเดียว และ angry santa หลายสี ทั้งสองงานเจ้าของเปลี่ยน filament และเปิด support ใน Snapmaker Orca ก่อนพิมพ์ งาน angry santa แปลงด้วยตัวแปลงเดิมที่ลบไปแล้ว
- ไฟล์หลายสี ไฟล์ที่ทำในโหมด Creator และไฟล์จากปุ่มหลังอัปเดต preset เป็น 2.4.2 เปิดในหน้าต่าง Snapmaker Orca ได้ ไม่ขึ้น dialog "Customized Preset" (เจ้าของตรวจ 5 ธันวาคม 2026)
- ไฟล์ที่ทำมาสำหรับ U1 อยู่แล้ว extension บันทึกตามเดิมทุกไบต์ (`keepNativeU1`)

**SPARKX i7** (Creality Print 7.3.3)
- แปลงจากหน้า MakerWorld จริงแล้วเปิดเป็น project ของ i7 ได้ ไม่ขึ้นหน้าต่าง "not from Creality Print" ทดสอบกับงานหลาย plate (11 และ 13 plate), งาน 2 สี และงาน 8 สีที่แยก plate ละสี
- เจ้าของพิมพ์ทดสอบหลายไฟล์แล้ว แต่ไม่ได้บันทึกว่าไฟล์ไหนและผลเป็นอย่างไร
- ผลการแปลง HexShelf และ Display Stand ตรงกับที่ Creality Print 7.3.3 แปลงเองทุกค่า ยกเว้น 4 ค่าที่ตั้งใจให้ต่าง (ดู `EXPECTED_DIFFERENCES` ใน `test/convert.test.ts`)

**หน้า MakerWorld และ extension**
- ปุ่มแปลงอยู่ใต้แถบ Download ไม่เลื่อนไปท้ายหน้าเมื่อ comment โหลดเสร็จ รายการเลือกเครื่องข้างปุ่มใช้ได้ แผงผลลัพธ์ปิดเองเมื่อไปหน้าโมเดลอื่น
- ค่า enum ที่ Bambu เขียนต่างจาก slicer อื่นถูกแปลแล้ว ไม่ขึ้นหน้าต่างแจ้งว่าค่าถูกแทน
- ภาษาไทยและอังกฤษ, หน้าต้อนรับตอนติดตั้ง, ลิงก์แจ้งปัญหาไปที่ GitHub Issues (ฟอร์มทั้งสองแบบแสดงบน GitHub ได้)
- test 160 รายการผ่าน

## ยังไม่ได้พิสูจน์

- **SPARKX i8, K2, K2 Pro, K2 Plus, K2 SE, K3** ผ่าน test แต่ยังไม่มีใครพิมพ์ไฟล์ที่แปลง ใน README ระบุว่า "Needs a tester" ในแอปไม่มีป้ายบอก ตามที่เจ้าของตัดสินใจ
- **K3 มี 4 หัวฉีด** ตัวแปลงให้ filament ทุกสีชี้ไปหัวที่ 1 แล้วพึ่ง `filament_map_mode` ของ Creality Print ให้กระจายเอง ยังไม่ได้ตรวจว่าทำงานจริง ไฟล์สีเดียวเปิดได้ปกติ
- **ปริมาณ purge ระหว่างสี** ยกมาจากไฟล์ต้นทาง ซึ่งคำนวณไว้สำหรับหัวของ Bambu
- **สีที่เปลี่ยนตามความสูง** (`custom_gcode_per_layer.xml`, `layer_config_ranges.xml`) งานระบายสีหลายสี และการรวมสีเมื่อ plate เดียวใช้สีเกินจำนวนช่อง ทดสอบกับข้อมูลสังเคราะห์เท่านั้น ตั้งแต่ 0.3.0 คำถามเรื่องสีเกินใช้กับ U1 ด้วย แต่ยังไม่ได้ลองกับไฟล์จริง
- **การดักไฟล์บนหน้าเว็บ** (ทิ้ง response เก่า, กัน `window.open`, ชื่อไฟล์จากหัวข้อหน้า) ทดสอบบน jsdom เท่านั้น
- **ค่าที่ตัดออกสำหรับรุ่นอื่น** แม่แบบเป็นของ i7 สำหรับรุ่นอื่น ตัวแปลงตัด key ที่ i7 ตั้งแต่รุ่นนั้นไม่ได้ตั้ง แล้วพึ่ง Creality Print ใส่ค่าเริ่มต้นให้ ข้อนี้อ่านจากซอร์ส และตรวจแล้วแค่กับ K3
- **จำนวนช่อง filament และแผ่นรองพิมพ์** ค่าเริ่มต้น 4 ช่องทุกรุ่น และรายชื่อแผ่น 5 แบบในหน้าตั้งค่า ยังไม่ได้ตรวจว่ารุ่นไหนรองรับอะไร
- **Firefox** ยังไม่รองรับ

## งานที่ค้าง

1. **ส่งขึ้น Chrome Web Store** ข้อความ listing, เหตุผลที่ขอสิทธิ์ และคำตอบแบบฟอร์มอยู่ใน `docs/chrome-web-store.md` นโยบายความเป็นส่วนตัวอยู่ใน `PRIVACY.md` ที่ยังขาดคือบัญชีนักพัฒนา และภาพหน้าจอกับภาพ promo ซึ่งเจ้าของต้องถ่ายตอน login MakerWorld พร้อมแล้วค่อยปิดรุ่น 0.4.0 ติด tag แล้ว zip `dist/chrome`
2. **อัปเกรดเครื่องมือพัฒนา** `npm audit` พบช่องโหว่ 7 ตัวใน vitest, esbuild และ vite ทั้งหมดเป็นเครื่องมือตอนพัฒนา ไม่ได้อยู่ใน extension การแก้ต้องอัปเกรดข้ามรุ่นหลัก ควรแยกเป็นงานต่างหาก
3. **ชื่อไฟล์ผลลัพธ์** ถ้า MakerWorld ไม่ส่งชื่อไฟล์มา จะใช้ชื่อโมเดลจากหัวข้อหน้าเว็บ ซึ่งไม่มีชื่อ profile
4. **แปลงช้าบางครั้ง** (เจ้าของเห็นเมื่อ 4 พฤศจิกายน 2026) คาดว่ามาจาก MakerWorld แต่ยังไม่ได้พิสูจน์ การแปลงเองวัดใน Node ได้ 0.5-2.7 วินาทีกับไฟล์ 3-8 MB ถ้าเกิดอีก ให้เปิด Console แล้ว filter `Amby MakerWorld Converter` จะเห็นเวลาของแต่ละช่วง

## เมื่อโปรแกรม slicer อัปเดต

preset ใน `src/assets/` ต้องสร้างใหม่ทุกครั้งที่ Creality Print หรือ Snapmaker Orca อัปเดต (`npm run presets`) ตอนนี้เป็นของ Creality Print 7.3.3.6461 (profile V3.19.0) และ Snapmaker Orca 2.4.2 (profile 02.03.09.00)

1. **ทำแม่แบบใหม่ในโปรแกรมรุ่นใหม่** ต้องเป็น project ที่สร้างใหม่จริง (File → New Project) ไม่ใช่ไฟล์ที่เปิดมาจากเครื่องอื่น เพราะค่าที่ preset ไม่ได้ตั้ง เช่นตำแหน่ง prime tower จะติดมาจากเครื่องนั้น
   - Creality: i7 หัว 0.4, Generic PLA 1 เส้น, cube 1 ชิ้น บันทึกเป็น `3mf-files/crealityprint/Cube.3mf`
   - Snapmaker: U1 หัว 0.4, `Generic PLA @U1 0.4 nozzle` 4 เส้น, cube 1 ชิ้น บันทึกเป็น `3mf-files/snapmaker/U1-template-2.4.2.3mf.3mf` (ชื่อไฟล์มี `.3mf` ซ้ำสองครั้ง) ถ้าเปลี่ยนชื่อไฟล์ ต้องแก้ path ใน `SLICERS` ของ `scripts/build-presets.mjs` ด้วย
2. **ทำไฟล์เฉลยใหม่** เปิดต้นฉบับใน `3mf-files/makerworld/` ด้วย Creality Print รุ่นใหม่ (i7 หัว 0.4, filament แบบ Hyper) แล้ว save ไปที่ `3mf-files/makerworld-to-i7/<ชื่อ>/<ชื่อ>.3mf` **ห้าม save ทับต้นฉบับ** เคยเกิดขึ้นแล้วครั้งหนึ่ง และต้องดาวน์โหลดต้นฉบับใหม่
3. รัน `npm run presets` แล้วตามด้วย typecheck, test และ build ถ้า test เทียบเฉลยไม่ผ่าน ให้ดูว่าค่าที่ต่างมาจากโปรแกรมรุ่นใหม่ หรือเป็นปัญหาของตัวแปลง อย่าแก้ test ให้ยอมรับค่าที่ต่าง

## สิ่งที่ควรรู้ก่อนแก้

- **ทำไมไฟล์เปิดเป็น native** Creality Print ถือว่า 3MF เป็นของตัวเองเมื่อมี `Metadata/creality.config` หรือ metadata `Application` มีคำว่า "Creality" ถ้าไม่มี มันจะใช้ตัวแปลงในตัว (`Check3mfVendor.cpp`) ซึ่งทิ้งค่าของ filament ฝั่ง Snapmaker Orca ดูจาก `Application` และ header ใน `slice_info.config`
- **ค่าตั้งประกอบจากอะไร** เริ่มจากแม่แบบ ทับด้วย preset ของเครื่อง, process และ filament ของรุ่นเป้าหมาย แล้วใส่ค่าที่ผู้สร้างแก้ไว้ (ช่องแรกของ `different_settings_to_system`) กลับเข้าไป ค่าที่ slicer รุ่นอื่นเขียนต่างกันแปลผ่าน `VALUE_TRANSLATIONS` ใน `src/core/settings.ts`
- **หน้าต่างของ slicer ต่างจาก CLI** หน้าต่างแทนค่าที่ไม่อยู่ใน `different_settings_to_system` ด้วยค่าของ preset ระบบ แต่ CLI ใช้ค่าในไฟล์ตรง ๆ ผลจาก CLI จึงยืนยันค่าในหน้าต่างไม่ได้
- **U1 ต้องมี 4 filament** ถ้าน้อยกว่า Snapmaker Orca จะนับหัวที่ว่างเป็น preset ที่ถูกแก้ แล้วขึ้น dialog ตัวแปลงจึงเติมเส้นสุดท้ายซ้ำให้ครบ (`padFilamentLists`)
- **การดักไฟล์จาก MakerWorld มี 2 ทาง** (1) response ของ request ที่ URL มี `f3mf` ซึ่งเป็น JSON ชี้ไปลิงก์จริง (2) ลิงก์ `.3mf` ที่หน้าเว็บเปิดเองเมื่อจำลิงก์ไว้แล้ว สคริปต์ในหน้าเว็บคัดลอกไฟล์เฉพาะตอนที่ผู้ใช้กดแปลง
- **ตำแหน่งปุ่ม** `src/extension/download-bar.ts` หาปุ่ม Download จากข้อความ ("3MF" หรือ "Bambu Studio") ที่กดได้และไม่อยู่ในลิงก์ โดยลอง `.primaryButton` ก่อน ถ้าหาไม่เจอ ปุ่มจะลอยที่มุมขวาล่าง
- **นับสีต่อ plate** CFS จำกัดจำนวนสีต่อการพิมพ์หนึ่งครั้ง จึงถามเรื่องสีเกินเฉพาะเมื่อ plate เดียวใช้สีเกินจำนวนช่อง
- **นโยบายความเร็ว** ใช้ค่าที่ต่ำกว่าระหว่างของผู้สร้างกับ preset ของเครื่อง ยกเว้น preset ที่เป็น 0 ซึ่งหมายถึงไม่จำกัด (`resolveMotionValue`) เจ้าของตัดสินใจคงไว้แบบนี้
- **เพิ่มรุ่นเครื่อง** เพิ่มในรายการ `SLICERS` ของ `scripts/build-presets.mjs` แล้วรัน `npm run presets` รุ่นใหม่จะขึ้นในหน้าตั้งค่าและในชุดทดสอบเอง อย่าลืมแก้ตารางใน README ทั้งสองภาษา
- **เพิ่มภาษา** เพิ่มพจนานุกรมใน `src/extension/i18n.ts` และใน `_locales/`

## โครงสร้างโค้ด

```
src/core/          ตัวแปลง ไม่ใช้ API ของเบราว์เซอร์ รันได้ทั้งใน Node และเบราว์เซอร์
  convert.ts       pipeline หลัก: analyze() และ convert()
  settings.ts      เลือก process preset ประกอบ project_settings.config และแปลค่า enum
  filaments.ts     จับคู่ filament ตัดสีที่ไม่ใช้ และรวมสี
  package.ts       แก้ XML ใน 3MF ย้าย plate และใส่ marker ของ slicer
  geometry.ts      วัดขนาดชิ้นงานจาก mesh
  paint.ts         ถอดและเข้ารหัสการระบายสี (paint_color)
  messages.ts      ข้อความของตัวแปลง เป็น code + params
src/extension/     Chrome extension (Manifest V3)
  injected.ts      รันในหน้าเว็บ ดักไฟล์ที่ MakerWorld ดาวน์โหลด
  content.ts       ปุ่มและแผงผลลัพธ์บนหน้า MakerWorld
  flow.ts          ขั้นตอนแปลงที่ปุ่มและหน้าตั้งค่าใช้ร่วมกัน และรายการเครื่อง
  u1.ts            ตรวจและเก็บไฟล์ที่ทำมาสำหรับ U1 อยู่แล้ว
  options.html/ts  หน้าตั้งค่าและตัวแปลงไฟล์
  i18n.ts          คำแปลไทยและอังกฤษ
  view.ts          HTML ของผลลัพธ์ ข้อผิดพลาด และคำถามเรื่องสีเกิน
src/assets/        สร้างโดย npm run presets ห้ามแก้ด้วยมือ
scripts/           build, สร้าง preset, สร้างไอคอนและโลโก้, CLI
test/              ชุดทดสอบ
design/            ภาพต้นฉบับของไอคอน แบนเนอร์ และโลโก้ Ambside
docs/              ข้อความสำหรับ Chrome Web Store
```

## คำสั่งที่ใช้บ่อย

```bash
npm test
npm run typecheck
npm run build            # ได้ dist/chrome สำหรับ Load unpacked
npm run convert -- --printer snapmaker-u1 "3mf-files/makerworld/HexShelf.3mf"
npm run presets          # ต้องมี Creality Print, Snapmaker Orca และแม่แบบใน 3mf-files/
npm run icons            # สร้างไอคอนและโลโก้จาก design/
```

หลัง build ต้องกด Reload ที่ `chrome://extensions` แล้ว refresh หน้า MakerWorld ไม่เช่นนั้นสคริปต์รุ่นเก่าจะค้างอยู่ในหน้า

## ไฟล์ที่ไม่อยู่ใน repo

`3mf-files/` ถูก ignore เพราะเป็นโมเดลของผู้สร้างบน MakerWorld ห้ามเอาขึ้น repo ถ้าย้ายเครื่องต้องคัดลอกไปเอง

- `makerworld/` ต้นฉบับจาก MakerWorld 7 ไฟล์ ใช้ในชุดทดสอบ (ถ้าไม่มี test ส่วนนั้นจะถูกข้าม)
- `makerworld-to-i7/` ไฟล์เดียวกันที่ Creality Print 7.3.3 แปลงเอง ใช้เป็นเฉลย ส่วนเฉลยของ 7.3.0 เก็บไว้เป็น `*-CP7.3.0.3mf`
- `crealityprint/Cube.3mf` และ `snapmaker/U1-template-2.4.2.3mf.3mf` แม่แบบของ `npm run presets`

`out/` เก็บผลจาก CLI

## ที่มาของข้อมูล

- ซอร์สของ Creality Print: https://github.com/CrealityOfficial/CrealityPrint (ส่วนโหลด 3MF อยู่ที่ `src/libslic3r/Format/bbs_3mf.cpp` และ `src/slic3r/GUI/Check3mfVendor.cpp`)
- ซอร์สของ Snapmaker Orca: https://github.com/Snapmaker/OrcaSlicer (การโหลด preset อยู่ที่ `src/libslic3r/Preset.cpp` และ `PresetBundle.cpp`)
