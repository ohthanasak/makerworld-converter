# Handoff

Amby MakerWorld Converter (เดิมชื่อ MakerWorld Converter และ MakerWorld to Creality): สถานะของโปรเจกต์ ณ วันที่ 5 ธันวาคม 2026 (เวอร์ชัน 0.4.0 ระหว่างทำ ดู `CHANGELOG.md`) สำหรับคนที่มารับงานต่อ ไม่ว่าจะเป็นเจ้าของโปรเจกต์เองหรือผู้ช่วย AI ในรอบถัดไป

## โปรเจกต์นี้คืออะไร

Chrome extension ที่แปลง print profile จาก MakerWorld (ไฟล์ 3MF ของ Bambu Studio) ให้เป็น project ของ Creality Print สำหรับ SPARKX i7, SPARKX i8, K2, K2 Pro, K2 Plus, K2 SE และ K3 และเป็น project ของ Snapmaker Orca สำหรับ Snapmaker U1 เจ้าของใช้ SPARKX i7 กับ Creality Print 7.3 และ Snapmaker U1 และตั้งใจใช้เองก่อน แล้วเผยแพร่ฟรีภายหลัง

ตั้งแต่ 0.3.0 เส้นทาง U1 ใช้ `src/core` เหมือนเครื่อง Creality (preset จาก Snapmaker Orca ที่ติดตั้ง) ก่อนหน้านี้เส้นทาง U1 เรียก engine ของ [makerworld-to-snapmaker-u1](https://github.com/Dragon2203/makerworld-to-snapmaker-u1) v1.9.0 ที่คัดลอกไว้ใน `vendor/` engine นี้ถูกลบออกใน 0.3.0 (5 ธันวาคม 2026) หลังเจ้าของทดสอบไฟล์ U1 จาก core แล้ว ผลตรวจ U1 ด้วย CLI ในหัวข้อถัดไปบางรายการเป็นของ engine เดิม ดูโค้ดเดิมได้จากประวัติ git ก่อน commit ที่ลบ

## สถานะปัจจุบัน

**ตรวจแล้วว่าใช้ได้**
- แปลงจากหน้า MakerWorld จริง และเปิดใน Creality Print 7.3 เป็น project ของ i7 โดยไม่ขึ้นหน้าต่าง "not from Creality Print"
- งานหลาย plate (11 และ 13 plate), งาน 2 สี, งาน 8 สีที่แยก plate ละสี
- ไฟล์ของ K3 แบบสีเดียวเปิดใน Creality Print ได้
- ภาษาไทย/อังกฤษ, ปุ่มเฟือง, หน้าต้อนรับตอนติดตั้ง, คำเตือนขนาดจากชิ้นงานจริง
- U1 (ตรวจด้วย CLI ของ Snapmaker Orca และ Chromium บนหน้า settings ที่ใช้ stub): ไฟล์ Bambu 6 ไฟล์และไฟล์ Orca ของเครื่องอื่น 2 ไฟล์ที่สร้างเพื่อทดสอบ slice ได้ครบทุก plate กับหัวฉีดทั้ง 4 ขนาด (32 ชุด) ส่วนไฟล์ U1 จริง 6 ไฟล์ออกมาตรงกับต้นฉบับทุกไบต์และ slice ได้ครบ
- U1 กับไฟล์ต้นฉบับจริงของ Adjustable Desk Stabilizer (CLI หัว 0.4): slice ครบ 6 plate รวมราว 9 ชม. 6 นาที เทียบกับ 8.2 ชม. บน MakerWorld, G-code ใช้ PLA 220°C/ฐาน 55°C และ TPU 240°C/ฐาน 35°C ตามต้นฉบับ, ไม่มี `M142` ไฟล์จริงอีก 6 ไฟล์ slice ผ่านเช่นกัน และ `Profile+-+128mm` ผ่านกับหัว 0.2, 0.6, 0.8
- U1 พิมพ์จริงแล้ว 1 งาน: angry santa หลายสี plate เดียว 4 ชิ้น ใช้ 5 filament (2 เส้นสีเดียวกัน `#E2DEDB`) เจ้าของแปลงจากปุ่มบนหน้า MakerWorld แล้วแก้ใน Snapmaker Orca 2.4.1 ก่อนพิมพ์ (เปลี่ยน filament เป็น `Snapmaker PLA SnapSpeed @U1`/`Snapmaker PLA Matte @U1` และเปิด support) ผลพิมพ์ดี (11 พฤศจิกายน 2026) ไฟล์ที่พิมพ์อยู่ที่ `D:\3D Print\Snapmaker\angry santa-U1.3mf` ไม่มีต้นฉบับจาก MakerWorld ในเครื่อง ต้นฉบับใช้เกิน 4 สี เจ้าของจึงเปลี่ยนสีหัวเข็มขัดเป็นสีขาวเองให้เหลือ 4 สี (เส้นที่ 4 จึงเป็น `#E2DEDB` ซ้ำกับเส้นที่ 3) คำเตือน "plate เดียวใช้เกิน 4 สี" (`tooManyOnPlate`) จึงถูกต้อง แต่เส้นทาง U1 ยังไม่มีตัวเลือกรวมสีที่ใกล้กันแบบเครื่อง Creality ผู้ใช้ต้องรวมสีเองใน Snapmaker Orca
- U1 กับ converter ของเราเอง (`src/core`, รุ่น 0.3.0): เจ้าของแปลง bladeholder-hex จากปุ่มบนหน้า MakerWorld เปิดใน Snapmaker Orca 2.4.1 เปลี่ยน filament ของหัวที่ 1 เป็น `Generic PETG` และเปิด support แล้วพิมพ์บน U1 ได้ดี (13 พฤศจิกายน 2026) ไฟล์ที่ได้จากปุ่มเป็นของ core จริง (header `X-SM-Client-Type`, 4 หัวเป็น `Generic PLA`, `different_settings_to_system` ว่าง) ไฟล์ทั้งสองอยู่ใน `D:\3D Print\Snapmaker\test\` ไฟล์ที่ save จากหน้าต่างมีแค่ `enable_support` ในรายการที่ต่างจาก preset
- U1 ไฟล์หลายสีจาก converter ของเรา และไฟล์ที่ทำในโหมด Creator ในหน้าต่าง Snapmaker Orca: เจ้าของแจ้งว่าทดสอบเรียบร้อย (5 ธันวาคม 2026) ไม่ได้บันทึกว่าใช้ไฟล์ไหน
- 0.3.1 กับ preset ของ Snapmaker Orca 2.4.2 และ Creality Print 7.3.3: เจ้าของแปลงจากปุ่มบนหน้า MakerWorld แล้วเปิดในทั้งสองโปรแกรม ผ่าน (5 ธันวาคม 2026)
- การแปลค่าที่ Bambu เขียนต่างจาก slicer อื่น (`VALUE_TRANSLATIONS`) และแผงผลลัพธ์ที่ปิดเองเมื่อไปหน้า model อื่น: เจ้าของลองบนหน้าจริงแล้วผ่าน (5 ธันวาคม 2026)
- ปุ่มบนหน้า MakerWorld: ปุ่มแปลงอยู่ใต้แถบ Download ของหน้า Pikachu (model 3078515) ไม่หายไปเมื่อ comment โหลดเสร็จ และรายการเลือกรุ่นข้างปุ่มเฟืองใช้ได้ เจ้าของยืนยันบนหน้าจริงที่ login แล้ว (13 พฤศจิกายน 2026)
- ชุดทดสอบ 199 รายการผ่าน รวมการเทียบกับไฟล์ที่ Creality Print แปลงเอง: ค่าตั้งตรงกันหมด ยกเว้น 4 key ที่ตั้งใจให้ต่าง
- เจ้าของทดลองพิมพ์ไฟล์ที่แปลงแล้วกับ SPARKX i7 หลายไฟล์แล้ว (พฤศจิกายน 2026) ยังไม่ได้บันทึกว่าไฟล์ไหนและผลเป็นอย่างไร เจ้าของจะพิมพ์ทดสอบอีกครั้งเมื่อแอปเป็นรุ่นสุดท้าย

**ยังไม่ได้พิสูจน์**
- สีที่เลือกตามความสูง (`custom_gcode_per_layer.xml` และ `layer_config_ranges.xml`): รูปแบบไฟล์ยืนยันจากซอร์สของ Creality Print แต่ทดสอบกับข้อมูลสังเคราะห์เท่านั้น ยังไม่ได้เปิดใน Creality Print
- ปริมาณ purge ระหว่างสียกมาจากไฟล์ต้นทาง ซึ่งคำนวณไว้สำหรับหัวของ Bambu
- K2, K2 Pro, K2 Plus, K2 SE, i8: ผ่านชุดทดสอบ แต่ยังไม่มีใครเปิดไฟล์ใน Creality Print
- plate เดียวที่ใช้สีเกินจำนวนช่อง และงานระบายสี (paint) หลายสี: ทดสอบกับข้อมูลสังเคราะห์เท่านั้น
- Firefox ยังไม่รองรับ
- U1: เจ้าของกดปุ่มบนหน้า MakerWorld และเปิดไฟล์ในหน้าต่าง Snapmaker Orca แล้ว 1 ไฟล์ (Adjustable Desk Stabilizer, 3 พฤศจิกายน 2026) ซึ่งเป็นรอบที่พบปัญหาด้านล่าง เจ้าของปิดงานตรวจไฟล์นี้ซ้ำในหน้าต่างหลังแก้เมื่อ 13 พฤศจิกายน 2026 โดยไม่ได้บันทึกผล (dialog, ค่า TPU และเวลาพิมพ์จึงยังไม่ได้ยืนยันในหน้าต่าง) งานพิมพ์ U1 ที่มีบันทึกมีงานเดียว ดูหัวข้อ "ตรวจแล้วว่าใช้ได้" พฤติกรรมของหน้าต่าง (dialog และการแทนค่าด้วย preset) อ่านจากซอร์ส `main` ของ Snapmaker/OrcaSlicer ซึ่งอาจไม่ตรงกับรุ่นที่ติดตั้งทุกบรรทัด
- การแก้ในส่วนหน้าเว็บ (ทิ้ง response เก่า, กัน `window.open`, ชื่อจากหัวข้อหน้า) ทดสอบบน jsdom เท่านั้น รูปแบบหัวข้อหน้า MakerWorld ในเทสต์เป็นการสันนิษฐาน ถ้าไม่ตรงจะได้ชื่อเต็มของหัวข้อหน้าแทน
- การรวมสีราย plate ของเครื่อง Creality ทดสอบกับข้อมูลสังเคราะห์เท่านั้น

## เรื่องที่ยังค้าง

**Snapmaker U1**
- preset ของ U1 อยู่ใน `src/assets/printers/snapmaker-u1.json` สร้างโดย `npm run presets` จาก Snapmaker Orca ที่ติดตั้ง ตอนนี้เป็นของ 2.4.2 (profile 02.03.09.00) แม่แบบคือ `3mf-files/snapmaker/U1-template-2.4.2.3mf.3mf` ซึ่งเจ้าของสร้างเป็น project ใหม่ (5 ธันวาคม 2026) แม่แบบต้องเป็น project ใหม่จริง ถ้าเปิดมาจากไฟล์ของเครื่องอื่น ค่าที่ preset ของ U1 ไม่ได้ตั้ง เช่นตำแหน่ง prime tower จะติดมาจากเครื่องนั้น หลังอัปเดต Snapmaker Orca ให้ทำแม่แบบใหม่แล้วรันอีกครั้ง
- preset ของ Creality สร้างจาก Creality Print 7.3.3.6461 (profile V3.19.0) แม่แบบคือ `3mf-files/crealityprint/Cube.3mf` (5 ธันวาคม 2026) ไฟล์เฉลยของ HexShelf และ Display Stand ใน `3mf-files/makerworld-to-i7/` แปลงใหม่ด้วย 7.3.3 จากต้นฉบับที่ดาวน์โหลดใหม่ (5 ธันวาคม 2026) เฉลยของ 7.3.0 เก็บไว้เป็น `*-CP7.3.0.3mf` ผลตรงกันทุกค่า ยกเว้น 4 ค่าที่ตั้งใจให้ต่าง
- `different_settings_to_system`: หน้าต่าง Snapmaker Orca แทนค่าที่ไม่อยู่ในรายการนี้ด้วยค่าของ preset ระบบ แต่ CLI ใช้ค่าในไฟล์ตรง ๆ ผล CLI จึงพิสูจน์ค่าในหน้าต่างไม่ได้
- ค่า enum ที่ Bambu เขียนต่างออกไปแปลผ่าน `VALUE_TRANSLATIONS` ใน `src/core/settings.ts` เทียบจากซอร์สของ Snapmaker Orca 2.4.1 และ Creality Print 7.3.2 ถ้า slicer รุ่นใหม่เพิ่มหรือเปลี่ยนค่า ต้องเทียบใหม่

**เครื่อง Creality**

1. **K3 เป็นเครื่อง 4 หัวฉีด** ส่วนอีก 6 รุ่นเป็นหัวเดียว ตัวแปลงเขียน filament ทุกสีให้ชี้ไปหัวที่ 1 และพึ่ง `filament_map_mode` ของ Creality Print ให้กระจายเอง ซึ่งยังไม่ได้ตรวจว่าทำงานจริง ไฟล์ `out/k3/Profile+-+128mm-K3.3mf` (สร้างด้วย CLI) ใช้ลองได้ ค่า purge ที่ยกมาก็ไม่ควรใช้กับเครื่องที่เปลี่ยนหัวแทนการไล่สี
2. **แผ่นรองพิมพ์ของ K3** ไฟล์ preset ของ Creality Print บอกค่าเริ่มต้นเป็น Cool Plate แต่เมื่อเปิดไฟล์ที่แปลงแล้ว Creality Print แสดง "Smooth PEI Plate / High Temp Plate" ยังไม่รู้ว่ามันเปลี่ยนค่าเองหรือค่าในไฟล์ model ไม่ถูกใช้ ตอนนี้ผู้ใช้เลือกแผ่นเองได้ในหน้า options
3. **จำนวนช่อง filament** ค่าเริ่มต้นเป็น 4 ทุกรุ่น ไม่ได้ตรวจว่าแต่ละรุ่นต่อ CFS ได้กี่ตัว
4. **รายชื่อแผ่นรองพิมพ์** ในหน้า options มี 5 แบบ รวบรวมจาก preset และข้อความของ Creality Print เอง ไม่ได้ตรวจว่ารุ่นไหนรับแผ่นไหน
5. **ค่าที่ลบออกสำหรับรุ่นอื่น** template มาจากไฟล์ของ i7 สำหรับรุ่นอื่นตัวแปลงลบ key ที่ i7 ตั้งแต่รุ่นนั้นไม่ได้ตั้ง (เช่น K2 Plus 32 key) โดยอาศัยว่า Creality Print ใส่ค่า default ให้ ข้อนี้อ่านจากซอร์สของ Creality Print และ K3 เปิดได้ปกติ แต่ยังไม่ได้ตรวจรุ่นอื่น
6. **นโยบายความเร็ว** `resolveMotionValue` ใน `src/core/settings.ts` ใช้ค่าที่ต่ำกว่าระหว่างของผู้สร้างกับ preset ของเครื่อง ยกเว้น preset ที่เป็น 0 ซึ่งหมายถึงไม่จำกัด เจ้าของตัดสินใจคงนโยบายนี้ไว้ (3 พฤศจิกายน 2026)
7. **ชื่อไฟล์ผลลัพธ์** ถ้า MakerWorld ไม่ส่งชื่อมา จะใช้ชื่อโมเดลจากหัวข้อหน้าเว็บ ซึ่งไม่มีชื่อ profile

**ทั่วไป**
- **บางครั้งแปลงและขึ้นหน้าต่าง save ช้า (4 พฤศจิกายน 2026)** เจ้าของเห็นว่าบางครั้งก็เร็วปกติ จึงคิดว่ามาจาก MakerWorld ซึ่งยังไม่ได้พิสูจน์ ส่วนแปลงวัดใน Node ได้ 0.5-1.3 วินาที (i7) และ 0.9-2.7 วินาที (U1) กับไฟล์ 3-8 MB ถ้าเกิดอีก ให้เปิด Console แล้ว filter `Amby MakerWorld Converter` ทุกการแปลงจะ log เวลาสะสมของแต่ละช่วง (กดปุ่ม, MakerWorld ตอบ, ดาวน์โหลดเสร็จ, แปลงเสร็จ, ส่งให้เบราว์เซอร์ save)

## ก่อนเผยแพร่

- **License: AGPL-3.0** ทั้งโปรเจกต์ (เจ้าของเลือกเมื่อ 5 ธันวาคม 2026) เพราะ preset ใน `src/assets/` มาจาก Creality Print และ Snapmaker Orca ซึ่งเป็น AGPL-3.0
- **ห้ามเอา `3mf-files/` ขึ้น repo** เป็นโมเดลของผู้สร้างบน MakerWorld ตอนนี้ถูก ignore ไว้แล้ว
- `"private": true` ใน `package.json` มีไว้กันไม่ให้ publish ขึ้น npm เท่านั้น ไม่เกี่ยวกับ repo
- ข้อความสำหรับ Chrome Web Store อยู่ใน `docs/chrome-web-store.md` นโยบายความเป็นส่วนตัวอยู่ใน `PRIVACY.md`
- ยังไม่มี: บัญชีนักพัฒนา, ภาพหน้าจอและภาพ promo (เจ้าของต้องถ่ายตอน login MakerWorld)
- ชื่อ "Amby MakerWorld Converter" (เจ้าของเลือกเมื่อ 5 ธันวาคม 2026 เห็นว่ามีหลาย extension บน store ใช้คำว่า MakerWorld ในชื่ออยู่แล้ว) ผู้พัฒนาคือ Ambside (ambside.com) logo อยู่ที่ `design/ambside-logo.jpg` และท้ายหน้า settings
- เครื่องที่ยังไม่ได้ทดสอบไม่มีป้ายในแอป (เจ้าของตัดสินใจเมื่อ 5 ธันวาคม 2026) แต่บอกไว้ในข้อความบน store, README และเอกสารนี้แทน รายการเครื่องเรียงให้ U1 ขึ้นก่อน

## โครงสร้างโค้ด

```
src/core/          ตัวแปลง ไม่ใช้ API ของเบราว์เซอร์ รันได้ทั้งใน Node และเบราว์เซอร์
  convert.ts       pipeline หลัก: analyze() และ convert()
  settings.ts      เลือก process preset และประกอบ project_settings.config
  filaments.ts     จับคู่ filament, ตัดสีที่ไม่ใช้, รวมสี
  package.ts       แก้ XML ใน 3MF, ย้าย plate, marker ของ Creality
  geometry.ts      วัดขนาดชิ้นงานจาก mesh
  paint.ts         ถอด/เข้ารหัสการระบายสี (paint_color)
  messages.ts      ข้อความทั้งหมดเป็น code + params และคำอังกฤษ
src/extension/     Chrome extension (Manifest V3)
  injected.ts      รันในโลกของหน้าเว็บ ดักการดาวน์โหลดของ MakerWorld
  content.ts       ปุ่มและแผงบนหน้า MakerWorld
  flow.ts          ขั้นตอนแปลงที่ปุ่มและหน้า options ใช้ร่วมกัน
  options.html/ts  หน้าตั้งค่าและตัวแปลงไฟล์
  i18n.ts          คำแปลไทย/อังกฤษทั้งหมด
  view.ts          HTML ของผลลัพธ์และคำถามเรื่องสีเกิน
src/assets/        ไฟล์ที่สร้างโดยสคริปต์ ห้ามแก้ด้วยมือ
scripts/           build, สร้าง preset, สร้างไอคอน, CLI
test/              ชุดทดสอบ
```

## สิ่งที่ควรรู้ก่อนแก้

- **ทำไมไฟล์ถึงเปิดเป็น native** Creality Print ถือว่า 3MF เป็นของตัวเองเมื่อมี `Metadata/creality.config` หรือ metadata `Application` มีคำว่า "Creality" ถ้าไม่มี มันจะใช้ตัวแปลงในตัว (`Check3mfVendor.cpp`) ซึ่งทิ้งค่าของ filament และจัดวัตถุไปกลางเตียง
- **ค่าตั้งประกอบจากอะไร** `template.json` (project ที่ Creality Print save สำหรับ i7) ทับด้วย preset ของเครื่อง, process และ filament ของรุ่นเป้าหมาย แล้วใส่ค่าที่ผู้สร้างแก้ (ช่องแรกของ `different_settings_to_system`) กลับเข้าไป
- **การดักไฟล์จาก MakerWorld มี 2 เส้นทาง** (1) ดัก response ของ request ที่ URL มี `f3mf` ซึ่งเป็น JSON ชี้ไปลิงก์จริง (2) ดักลิงก์ `.3mf` ที่หน้าเว็บเปิดตรง ๆ เมื่อ MakerWorld มีลิงก์ที่จำไว้แล้ว เส้นทางที่ 2 เพิ่มมาหลังพบว่าเส้นทางแรกอย่างเดียวพัง
- **ตำแหน่งปุ่ม** `src/extension/download-bar.ts` หาปุ่ม Download ของ MakerWorld จากข้อความ ("3MF" หรือ "Bambu Studio") โดยต้องกดได้ (`cursor: pointer`), ไม่อยู่ในลิงก์ และลองจาก `.primaryButton` ก่อน เพราะ comment ที่มีคำว่า "Bambu Studio" เคยดึงปุ่มไปไว้ท้ายหน้า ถ้าหาไม่เจอ ปุ่มจะลอยที่มุมขวาล่าง ตอนกด "Download 3MF" จะกดที่ตัวข้อความด้านใน เพราะ MakerWorld มีตัวรับคลิกหลายชั้น ถ้าปุ่มหลักเป็น "Open in Bambu Studio" ตัว "Download 3MF" จะอยู่ในเมนูใต้ลูกศร และจะไม่กดปุ่มที่เปิด slicer
- **grid ของ plate** ระยะห่างระหว่าง plate เท่ากับขนาดเตียง × 1.2 ทั้งใน Bambu Studio และ Creality Print ยืนยันจากไฟล์จริงแล้ว
- **นับสีต่อ plate** ข้อจำกัดของ CFS คือจำนวนสีต่อการพิมพ์หนึ่งครั้ง จึงถามเรื่องสีเกินเฉพาะเมื่อ plate เดียวใช้เกินจำนวนช่อง
- **เพิ่มรุ่นเครื่อง** เพิ่มรายการใน `PRINTERS` ที่ `scripts/build-presets.mjs` แล้วรัน `npm run presets` รุ่นใหม่จะขึ้นในหน้า options และชุดทดสอบเอง
- **เพิ่มภาษา** เพิ่มพจนานุกรมใน `src/extension/i18n.ts` และตัวเลือกใน `options.html`

## คำสั่งที่ใช้บ่อย

```bash
npm test                 # ชุดทดสอบ
npm run typecheck
npm run build            # ได้ dist/chrome สำหรับ Load unpacked
npm run convert -- --printer k2-plus "3mf-files/makerworld/HexShelf.3mf"
npm run presets          # ต้องมี Creality Print 7.3 และไฟล์ template ใน 3mf-files/crealitycloud
npm run icons
```

หลัง build ให้กด Reload ที่ `chrome://extensions` แล้ว refresh หน้า MakerWorld เสมอ ไม่เช่นนั้นสคริปต์รุ่นเก่าจะค้างอยู่ในหน้า

## ไฟล์ที่ไม่อยู่ใน repo

- `3mf-files/makerworld/` ไฟล์ต้นฉบับจาก MakerWorld 7 ไฟล์ ใช้ในชุดทดสอบ (ถ้าไม่มี ชุดทดสอบส่วนนั้นจะถูกข้าม)
- `3mf-files/makerworld-to-i7/` ไฟล์เดียวกันที่ Creality Print แปลงเอง ใช้เป็นเฉลย
- `3mf-files/crealitycloud/organizer#3 sparkx-i7.3mf` project ที่ Creality Print 7.3 save สำหรับ i7 เป็นที่มาของ `template.json`
- `out/` ผลจาก CLI และ harness ทดสอบในเบราว์เซอร์

ถ้าย้ายเครื่อง ต้องคัดลอก `3mf-files/` ไปเอง

## ที่มาของข้อมูล

- ซอร์สของ Creality Print: https://github.com/CrealityOfficial/CrealityPrint (ส่วนโหลด 3MF อยู่ที่ `src/libslic3r/Format/bbs_3mf.cpp` และ `src/slic3r/GUI/Check3mfVendor.cpp`)
- engine เดิมของ U1 (ลบแล้วใน 0.3.0): https://github.com/Dragon2203/makerworld-to-snapmaker-u1
- ซอร์สของ Snapmaker Orca: https://github.com/Snapmaker/OrcaSlicer (การโหลด preset อยู่ที่ `src/libslic3r/Preset.cpp` และ `PresetBundle.cpp`)
