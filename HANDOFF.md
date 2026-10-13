# Handoff

สถานะของโปรเจกต์ ณ วันที่ 14 ตุลาคม 2026 (เวอร์ชัน 0.2.0) สำหรับคนที่มารับงานต่อ ไม่ว่าจะเป็นเจ้าของโปรเจกต์เองหรือผู้ช่วย AI ในรอบถัดไป

## โปรเจกต์นี้คืออะไร

Chrome extension ที่แปลง print profile จาก MakerWorld (ไฟล์ 3MF ของ Bambu Studio) ให้เป็น project ของ Creality Print สำหรับ SPARKX i7, SPARKX i8, K2, K2 Pro, K2 Plus, K2 SE และ K3 เจ้าของใช้ SPARKX i7 กับ Creality Print 7.3 และตั้งใจใช้เองก่อน แล้วเผยแพร่ฟรีภายหลัง

## สถานะปัจจุบัน

**ตรวจแล้วว่าใช้ได้**
- แปลงจากหน้า MakerWorld จริง และเปิดใน Creality Print 7.3 เป็น project ของ i7 โดยไม่ขึ้นหน้าต่าง "not from Creality Print"
- งานหลาย plate (11 และ 13 plate), งาน 2 สี, งาน 8 สีที่แยก plate ละสี
- ไฟล์ของ K3 แบบสีเดียวเปิดใน Creality Print ได้
- ภาษาไทย/อังกฤษ, ปุ่มเฟือง, หน้าต้อนรับตอนติดตั้ง, คำเตือนขนาดจากชิ้นงานจริง
- ชุดทดสอบ 89 รายการผ่าน รวมการเทียบกับไฟล์ที่ Creality Print แปลงเอง: ค่าตั้ง 660 key ตรงกันหมด ยกเว้น 3 key ที่ตั้งใจให้ต่าง

**ยังไม่ได้พิสูจน์**
- ยังไม่มีไฟล์ที่แปลงแล้วถูกพิมพ์จริง เจ้าของจะทดสอบพิมพ์กับ SPARKX i7 แล้วกลับมาแจ้งผล
- ปริมาณ purge ระหว่างสียกมาจากไฟล์ต้นทาง ซึ่งคำนวณไว้สำหรับหัวของ Bambu
- K2, K2 Pro, K2 Plus, K2 SE, i8: ผ่านชุดทดสอบ แต่ยังไม่มีใครเปิดไฟล์ใน Creality Print
- plate เดียวที่ใช้สีเกินจำนวนช่อง และงานระบายสี (paint) หลายสี: ทดสอบกับข้อมูลสังเคราะห์เท่านั้น
- Firefox ยังไม่รองรับ

## เรื่องที่ยังค้าง

1. **K3 เป็นเครื่อง 4 หัวฉีด** ส่วนอีก 6 รุ่นเป็นหัวเดียว ตัวแปลงเขียน filament ทุกสีให้ชี้ไปหัวที่ 1 และพึ่ง `filament_map_mode` ของ Creality Print ให้กระจายเอง ซึ่งยังไม่ได้ตรวจว่าทำงานจริง ไฟล์ `out/k3/Profile+-+128mm-K3.3mf` (สร้างด้วย CLI) ใช้ลองได้ ค่า purge ที่ยกมาก็ไม่ควรใช้กับเครื่องที่เปลี่ยนหัวแทนการไล่สี
2. **แผ่นรองพิมพ์ของ K3** ไฟล์ preset ของ Creality Print บอกค่าเริ่มต้นเป็น Cool Plate แต่เมื่อเปิดไฟล์ที่แปลงแล้ว Creality Print แสดง "Smooth PEI Plate / High Temp Plate" ยังไม่รู้ว่ามันเปลี่ยนค่าเองหรือค่าในไฟล์ model ไม่ถูกใช้ ตอนนี้ผู้ใช้เลือกแผ่นเองได้ในหน้า options
3. **จำนวนช่อง filament** ค่าเริ่มต้นเป็น 4 ทุกรุ่น ไม่ได้ตรวจว่าแต่ละรุ่นต่อ CFS ได้กี่ตัว
4. **รายชื่อแผ่นรองพิมพ์** ในหน้า options มี 5 แบบ รวบรวมจาก preset และข้อความของ Creality Print เอง ไม่ได้ตรวจว่ารุ่นไหนรับแผ่นไหน
5. **ค่าที่ลบออกสำหรับรุ่นอื่น** template มาจากไฟล์ของ i7 สำหรับรุ่นอื่นตัวแปลงลบ key ที่ i7 ตั้งแต่รุ่นนั้นไม่ได้ตั้ง (เช่น K2 Plus 32 key) โดยอาศัยว่า Creality Print ใส่ค่า default ให้ ข้อนี้อ่านจากซอร์สของ Creality Print และ K3 เปิดได้ปกติ แต่ยังไม่ได้ตรวจรุ่นอื่น
6. **นโยบายความเร็ว** `resolveMotionValue` ใน `src/core/settings.ts` ใช้ค่าที่ต่ำกว่าระหว่างของผู้สร้างกับ preset ของเครื่อง เจ้าของยังไม่ได้ตัดสินใจว่าจะคงไว้หรือเปลี่ยน
7. **ชื่อไฟล์ผลลัพธ์** ถ้า MakerWorld ไม่ส่งชื่อมา จะใช้ชื่อโมเดลจากหัวข้อหน้าเว็บ ซึ่งไม่มีชื่อ profile

## ก่อนเผยแพร่

- **License ยังไม่ได้เลือก** ไฟล์ใน `src/assets/` สร้างจาก preset ของ Creality Print (AGPL-3.0) จึงต้องเลือก license ที่เข้ากันได้ ทางเลือกคือใช้ AGPL-3.0 ทั้งโปรเจกต์ หรือเลิกแนบ preset แล้วให้ผู้ใช้ import จาก Creality Print ในเครื่องตัวเอง
- **ห้ามเอา `3mf-files/` ขึ้น repo สาธารณะ** เป็นโมเดลของผู้สร้างบน MakerWorld ตอนนี้ถูก ignore ไว้แล้ว
- `"private": true` ใน `package.json` และ repo บน GitHub เป็น private
- ยังไม่มีหน้า Chrome Web Store, นโยบายความเป็นส่วนตัว และภาพหน้าจอสำหรับ README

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
- **ตำแหน่งปุ่ม** หาปุ่ม Download ของ MakerWorld จากข้อความ ("3MF" หรือ "Bambu Studio") และขนาด ไม่ใช้ชื่อ class ถ้าหาไม่เจอ ปุ่มจะลอยที่มุมขวาล่าง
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

- `3mf-files/makerworld/` ไฟล์ต้นฉบับจาก MakerWorld 6 ไฟล์ ใช้ในชุดทดสอบ (ถ้าไม่มี ชุดทดสอบส่วนนั้นจะถูกข้าม)
- `3mf-files/makerworld-to-i7/` ไฟล์เดียวกันที่ Creality Print แปลงเอง ใช้เป็นเฉลย
- `3mf-files/crealitycloud/organizer#3 sparkx-i7.3mf` project ที่ Creality Print 7.3 save สำหรับ i7 เป็นที่มาของ `template.json`
- `out/` ผลจาก CLI และ harness ทดสอบในเบราว์เซอร์

ถ้าย้ายเครื่อง ต้องคัดลอก `3mf-files/` ไปเอง

## ที่มาของข้อมูล

- ซอร์สของ Creality Print: https://github.com/CrealityOfficial/CrealityPrint (ส่วนโหลด 3MF อยู่ที่ `src/libslic3r/Format/bbs_3mf.cpp` และ `src/slic3r/GUI/Check3mfVendor.cpp`)
- extension ต้นแบบที่ศึกษา: https://github.com/Dragon2203/makerworld-to-snapmaker-u1 (ไม่ได้ใช้โค้ด เพราะบางส่วนเป็น PolyForm Noncommercial)
