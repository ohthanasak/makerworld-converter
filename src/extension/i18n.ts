// Interface languages. English wording of the converter's own messages comes from the
// core; this file adds the interface strings and every translation.
import { ENGLISH, fillTemplate, type Message, type MessageCode } from '../core/convert';
import type { MessageParams } from '../core/types';
import { loadSettings } from './storage';

export type Language = 'en' | 'th';
export type LanguageSetting = Language | 'auto';

const UI_ENGLISH = {
  'button.convert': 'Convert for {printer}',
  'button.settings': 'Settings: printer, nozzle, build plate',
  'button.printer': 'Printer to convert for',
  'error.printerNotSaved': 'The printer could not be changed. Refresh this page and try again.',
  'report.changeSettings': 'Wrong printer or nozzle? Change the settings',
  'welcome.title': 'Welcome! Choose your printer to get started',
  'welcome.text':
    'Pick your printer, nozzle and build plate below. Then open any model on MakerWorld and press the Convert button under "Download 3MF". You can come back here any time with the gear button next to it, or the extension icon in the toolbar.',
  'welcome.dismiss': 'Got it',
  'panel.close': 'Close',
  'status.asking': 'Asking MakerWorld for the 3MF…',
  'status.clickDownload':
    'Now click MakerWorld\'s own "Download 3MF" (it may be under the arrow of the green button). The file will be converted instead of saved.',
  'status.downloading': 'Downloading the project…',
  'status.converting': 'Converting…',
  'status.cancelled': 'Cancelled. Nothing was downloaded.',
  'error.title': 'Could not convert',
  'error.noDownload': 'No download was seen. Sign in to MakerWorld, then choose "Download 3MF" after pressing the button.',
  'error.requestsSeen': 'While waiting, the page requested: {urls}',
  'error.noRequests': 'While waiting, the page made no requests at all.',
  'error.notDelivered': 'MakerWorld did not deliver the file: {reason}',
  'error.notAFile': 'MakerWorld sent something that is neither a 3MF nor a download link.',
  'error.noLink': 'MakerWorld did not provide a download link. You may need to sign in or pass a verification first.',
  'error.httpStatus': 'Downloading the 3MF failed (HTTP {status}).',
  'report.title': 'Converted for the {printer}',
  'report.slot': 'Slot {slot}: {preset}',
  'report.merged': '(colours {sources} merged)',
  'report.kept': '{count} creator settings kept',
  'report.left': ", {count} left to the printer's preset",
  'report.check': 'Open the file in {slicer} and check it before printing.',
  'report.u1Check': 'Open the file in Snapmaker Orca and check it before printing.',
  'report.u1Unchanged': 'This project was already made for the Snapmaker U1, so nothing in it was changed.',
  'report.u1UnchangedTitle': 'Ready for the {printer}',
  'report.u1Nozzle': 'nozzle {nozzle} mm',
  'report.u1NozzleKept': 'This project is set up for a {project} mm nozzle and your settings say {selected} mm. It was left as it is, so change the printer in Snapmaker Orca if you print with {selected} mm.',
  'report.u1NozzleChanged': 'The creator used a {project} mm nozzle. This file is set up for your {selected} mm nozzle, so check the layer height and line widths.',
  'report.u1LayerClamped': 'A {nozzle} mm nozzle cannot print the creator\'s {from} mm layers, so the layer height is now {to} mm.',
  'report.u1Actions': 'Adjustments made for the U1: {count}',
  'report.u1TooManyFilaments': 'One plate in this project needs {count} filaments and the U1 has 4 toolheads. Reduce its colours in Snapmaker Orca before slicing.',
  'options.u1Hint': 'The file opens in Snapmaker Orca. The U1 uses its four toolheads and its default build plate; the slot and plate settings apply to Creality printers only.',
  'u1.action.tree-support-variable-layer-style': 'Variable layer height does not work with this tree support style, so the style was changed to Tree Hybrid.',
  'u1.action.reset-negative-raft-first-layer-expansion': 'A negative raft first-layer expansion is not valid on the U1, so it was reset to the U1 default.',
  'u1.action.force-exclude-object': 'Exclude Object was turned on, which Adaptive Bed Mesh and object-aware features need.',
  'u1.action.fix-multi-plate-positioning': 'Objects on each plate were moved from the source printer\'s plate layout to the U1\'s.',
  'u1.action.use-u1-filament-preset': 'Filament presets made for other printers were replaced by the U1 presets for the same material. The creator\'s values are kept, without the other printer\'s G-code.',
  'u1.action.limit-u1-flow': 'Flow limits above the U1 preset were lowered to it, because the creator set them on another printer. The print may take longer than MakerWorld shows.',
  'u1.warning.flow-limit-lost': 'The filament flow limits could not be read from this project, so the slicer will use a very low default and prints will be slow. Choose the filaments again in Snapmaker Orca.',
  'u1.warning.tree-variable': 'Variable layer height does not work with Tree Default or Organic support on the U1.',
  'u1.warning.plate-positioning-skipped': 'Objects were not moved to the U1\'s plate layout because the project lacks the data for it. Check where they sit on each plate.',
  'u1.warning.plate-unlinked': '{count} objects could not be matched to a plate, so their plates were left unchanged. Check where they sit.',
  'u1.warning.plate-skipped': '{count} plates could not be adjusted safely and were left unchanged. Check where their objects sit.',
  'u1.error.copy-input': 'The downloaded 3MF is empty or damaged. Try downloading the model again.',
  'u1.error.load-source-zip': 'The 3MF could not be opened. Try again; if it keeps failing, the file itself may be damaged.',
  'u1.error.parse-source-project': 'The project in this 3MF could not be read. It may not be a Bambu Studio project.',
  'u1.error.build-u1-project': 'The Snapmaker U1 project could not be created from this file.',
  'u1.error.other': 'The conversion to Snapmaker U1 failed. Reload the page and try again.',
  'overflow.title': 'This project uses {count} filaments',
  'overflow.question': 'Your printer is set up for {slots}. What should happen to the extra ones?',
  'overflow.questionPlate': 'Your printer is set up for {slots}, and one plate alone needs {max}. What should happen to the extra ones?',
  'overflow.mergePreview': 'Merging would print these with their closest match:',
  'overflow.merge': 'Merge closest colours',
  'overflow.keep': 'Keep all {count}',
  'overflow.cancel': 'Cancel',
  'options.title': 'MakerWorld Converter',
  'options.settings': 'Settings',
  'options.group.printer': 'Printer',
  'options.group.conversion': 'Conversion',
  'options.footer': 'Everything is converted on your computer; nothing is uploaded',
  'options.printer': 'Your printer',
  'options.slots': 'Filament slots',
  'options.slotsHint': 'One CFS unit holds 4 filaments. Choose more only if several units are connected.',
  'options.bed': 'Build plate',
  'options.bed.default': "The printer's default",
  'options.language': 'Language',
  'options.language.auto': 'Automatic',
  'options.nozzle': 'Nozzle on your printer',
  'options.family': 'Filament presets to use',
  'options.family.generic': 'Generic (safe for any brand)',
  'options.family.hyper': 'Creality Hyper series (faster)',
  'options.filamentValues': 'Temperatures, fans and cooling',
  'options.filamentValues.preset': "From your printer's preset for the material (recommended)",
  'options.filamentValues.creator': "From the creator's project, tuned on their printer",
  'options.overflow': 'When there are more filaments than slots',
  'options.overflow.ask': 'Ask me each time',
  'options.overflow.merge': 'Merge the closest colours',
  'options.overflow.keep': 'Keep them all and warn me',
  'options.overflow.stop': 'Do not convert',
  'options.scope': 'Count the filaments',
  'options.scope.plate': 'Per plate - many colours are fine if each plate fits the slots',
  'options.scope.project': 'For the whole project - always react when it has more colours than slots',
  'options.saved': 'Saved.',
  'options.convertFile': 'Convert a file',
  'options.convertFileHint': 'For a 3MF you already downloaded from MakerWorld. Nothing leaves your computer.',
  'options.drop': 'Drop a .3mf here, or click to choose one',
  'options.cancelled': 'Cancelled. Nothing was saved.',
} as const;

export type UiKey = keyof typeof UI_ENGLISH;
type Dictionary = Record<UiKey | MessageCode, string>;

const THAI: Dictionary = {
  'button.convert': 'แปลงสำหรับ {printer}',
  'button.settings': 'ตั้งค่า: เครื่องพิมพ์ หัวฉีด แผ่นรองพิมพ์',
  'button.printer': 'เครื่องพิมพ์ที่จะแปลงให้',
  'error.printerNotSaved': 'เปลี่ยนเครื่องพิมพ์ไม่สำเร็จ กรุณา refresh หน้านี้แล้วลองใหม่',
  'report.changeSettings': 'เครื่องพิมพ์หรือหัวฉีดไม่ตรง? เปลี่ยนการตั้งค่า',
  'welcome.title': 'ยินดีต้อนรับ! เลือกเครื่องพิมพ์ของคุณเพื่อเริ่มใช้งาน',
  'welcome.text':
    'เลือกเครื่องพิมพ์ หัวฉีด และแผ่นรองพิมพ์ด้านล่าง จากนั้นเปิดโมเดลใดก็ได้บน MakerWorld แล้วกดปุ่มแปลงที่อยู่ใต้ปุ่ม "Download 3MF" กลับมาหน้านี้ได้ทุกเมื่อด้วยปุ่มเฟืองข้างปุ่มแปลง หรือไอคอนของ extension บนแถบเครื่องมือ',
  'welcome.dismiss': 'เข้าใจแล้ว',
  'panel.close': 'ปิด',
  'status.asking': 'กำลังขอไฟล์ 3MF จาก MakerWorld…',
  'status.clickDownload':
    'กดปุ่ม "Download 3MF" ของ MakerWorld ได้เลย (อาจอยู่ใต้ลูกศรของปุ่มสีเขียว) ไฟล์จะถูกแปลงแทนการบันทึกตามปกติ',
  'status.downloading': 'กำลังดาวน์โหลดโปรเจกต์…',
  'status.converting': 'กำลังแปลง…',
  'status.cancelled': 'ยกเลิกแล้ว ไม่มีไฟล์ถูกดาวน์โหลด',
  'error.title': 'แปลงไม่สำเร็จ',
  'error.noDownload': 'ไม่พบการดาวน์โหลด กรุณาเข้าสู่ระบบ MakerWorld แล้วกด "Download 3MF" หลังจากกดปุ่มแปลง',
  'error.requestsSeen': 'ระหว่างรอ หน้าเว็บเรียกไปที่: {urls}',
  'error.noRequests': 'ระหว่างรอ หน้าเว็บไม่ได้ส่งคำขอใดเลย',
  'error.notDelivered': 'MakerWorld ไม่ได้ส่งไฟล์มา: {reason}',
  'error.notAFile': 'สิ่งที่ MakerWorld ส่งมาไม่ใช่ไฟล์ 3MF และไม่ใช่ลิงก์ดาวน์โหลด',
  'error.noLink': 'MakerWorld ไม่ได้ให้ลิงก์ดาวน์โหลด อาจต้องเข้าสู่ระบบหรือผ่านการยืนยันตัวตนก่อน',
  'error.httpStatus': 'ดาวน์โหลดไฟล์ 3MF ไม่สำเร็จ (HTTP {status})',
  'report.title': 'แปลงสำหรับ {printer} แล้ว',
  'report.slot': 'ช่อง {slot}: {preset}',
  'report.merged': '(รวมสี {sources})',
  'report.kept': 'คงค่าที่ผู้สร้างตั้งไว้ {count} รายการ',
  'report.left': ' และใช้ค่าของเครื่องแทน {count} รายการ',
  'report.check': 'เปิดไฟล์ใน {slicer} และตรวจสอบก่อนพิมพ์',
  'report.u1Check': 'เปิดไฟล์ใน Snapmaker Orca และตรวจสอบก่อนพิมพ์',
  'report.u1Unchanged': 'โปรเจกต์นี้ทำมาสำหรับ Snapmaker U1 อยู่แล้ว จึงไม่ได้แก้ไขอะไรในไฟล์',
  'report.u1UnchangedTitle': 'พร้อมใช้กับ {printer}',
  'report.u1Nozzle': 'หัวฉีด {nozzle} มม.',
  'report.u1NozzleKept': 'โปรเจกต์นี้ตั้งไว้สำหรับหัวฉีด {project} มม. แต่การตั้งค่าของคุณคือ {selected} มม. ไฟล์นี้ไม่ได้ถูกแก้ไข ถ้าพิมพ์ด้วย {selected} มม. กรุณาเปลี่ยนเครื่องใน Snapmaker Orca',
  'report.u1NozzleChanged': 'ผู้สร้างใช้หัวฉีด {project} มม. ไฟล์นี้ตั้งค่าเป็นหัวฉีด {selected} มม. ตามการตั้งค่าของคุณ กรุณาตรวจความสูงชั้นและความกว้างเส้น',
  'report.u1LayerClamped': 'หัวฉีด {nozzle} มม. พิมพ์ชั้นสูง {from} มม. ของผู้สร้างไม่ได้ จึงปรับความสูงชั้นเป็น {to} มม.',
  'report.u1Actions': 'ปรับค่าให้เข้ากับ U1 {count} รายการ',
  'report.u1TooManyFilaments': 'มี plate หนึ่งในโปรเจกต์นี้ที่ใช้เส้นพลาสติก {count} สี แต่ U1 มี 4 หัวพิมพ์ กรุณาลดสีของ plate นั้นใน Snapmaker Orca ก่อน slice',
  'options.u1Hint': 'ไฟล์จะเปิดใน Snapmaker Orca โดย U1 ใช้หัวพิมพ์ 4 หัวและแผ่นรองพิมพ์ค่าเริ่มต้นของเครื่อง ส่วนการตั้งจำนวนช่องและแผ่นรองพิมพ์ใช้กับเครื่อง Creality เท่านั้น',
  'u1.action.tree-support-variable-layer-style': 'ความสูงชั้นแบบปรับได้ใช้กับ support แบบต้นไม้รูปแบบนี้ไม่ได้ จึงเปลี่ยนเป็น Tree Hybrid',
  'u1.action.reset-negative-raft-first-layer-expansion': 'ค่าการขยายชั้นแรกของ raft ที่ติดลบใช้กับ U1 ไม่ได้ จึงกลับไปใช้ค่าเริ่มต้นของ U1',
  'u1.action.force-exclude-object': 'เปิด Exclude Object เพราะ Adaptive Bed Mesh และฟีเจอร์ที่ทำงานรายชิ้นงานต้องใช้',
  'u1.action.fix-multi-plate-positioning': 'ย้ายชิ้นงานในแต่ละ plate จากผังของเครื่องต้นทางมาเป็นผังของ U1',
  'u1.action.use-u1-filament-preset': 'เปลี่ยน preset เส้นพลาสติกของเครื่องอื่นเป็น preset ของ U1 ที่เป็นวัสดุเดียวกัน โดยคงค่าของผู้สร้างไว้ และเอา G-code ของเครื่องอื่นออก',
  'u1.action.limit-u1-flow': 'ลดเพดานอัตราการไหลที่สูงกว่า preset ของ U1 ลงมาเท่า preset เพราะผู้สร้างตั้งไว้สำหรับเครื่องอื่น เวลาพิมพ์จึงอาจนานกว่าที่ MakerWorld แสดง',
  'u1.warning.flow-limit-lost': 'อ่านค่าจำกัดอัตราการไหลของเส้นพลาสติกจากโปรเจกต์นี้ไม่ได้ slicer จะใช้ค่าเริ่มต้นที่ต่ำมาก ทำให้พิมพ์ช้า กรุณาเลือกเส้นพลาสติกใหม่ใน Snapmaker Orca',
  'u1.warning.tree-variable': 'ความสูงชั้นแบบปรับได้ใช้กับ support แบบ Tree Default หรือ Organic บน U1 ไม่ได้',
  'u1.warning.plate-positioning-skipped': 'ไม่ได้ย้ายชิ้นงานมาเป็นผังของ U1 เพราะโปรเจกต์ไม่มีข้อมูลที่ต้องใช้ กรุณาตรวจตำแหน่งชิ้นงานในแต่ละ plate',
  'u1.warning.plate-unlinked': 'มีชิ้นงาน {count} ชิ้นที่จับคู่กับ plate ไม่ได้ จึงไม่ได้แก้ plate เหล่านั้น กรุณาตรวจตำแหน่งชิ้นงาน',
  'u1.warning.plate-skipped': 'มี {count} plate ที่ปรับอย่างปลอดภัยไม่ได้ จึงไม่ได้แก้ไข กรุณาตรวจตำแหน่งชิ้นงานใน plate เหล่านั้น',
  'u1.error.copy-input': 'ไฟล์ 3MF ที่ดาวน์โหลดมาว่างเปล่าหรือเสียหาย กรุณาดาวน์โหลดโมเดลอีกครั้ง',
  'u1.error.load-source-zip': 'เปิดไฟล์ 3MF ไม่ได้ กรุณาลองใหม่ ถ้ายังไม่ได้ ไฟล์อาจเสียหาย',
  'u1.error.parse-source-project': 'อ่านโปรเจกต์ในไฟล์ 3MF นี้ไม่ได้ ไฟล์อาจไม่ใช่โปรเจกต์ของ Bambu Studio',
  'u1.error.build-u1-project': 'สร้างโปรเจกต์ Snapmaker U1 จากไฟล์นี้ไม่ได้',
  'u1.error.other': 'แปลงเป็น Snapmaker U1 ไม่สำเร็จ กรุณา refresh หน้าเว็บแล้วลองใหม่',
  'overflow.title': 'โปรเจกต์นี้ใช้เส้นพลาสติก {count} สี',
  'overflow.question': 'เครื่องของคุณตั้งไว้ {slots} ช่อง จะทำอย่างไรกับสีที่เกิน?',
  'overflow.questionPlate': 'เครื่องของคุณตั้งไว้ {slots} ช่อง แต่มีแผ่นเดียวที่ต้องใช้ถึง {max} สี จะทำอย่างไรกับสีที่เกิน?',
  'overflow.mergePreview': 'ถ้ารวมสี สีเหล่านี้จะพิมพ์ด้วยสีที่ใกล้ที่สุดแทน:',
  'overflow.merge': 'รวมสีที่ใกล้กัน',
  'overflow.keep': 'เก็บไว้ทั้ง {count} สี',
  'overflow.cancel': 'ยกเลิก',
  'options.title': 'MakerWorld Converter',
  'options.settings': 'การตั้งค่า',
  'options.group.printer': 'เครื่องพิมพ์',
  'options.group.conversion': 'การแปลง',
  'options.footer': 'แปลงไฟล์ในเครื่องของคุณทั้งหมด ไม่มีการอัปโหลด',
  'options.printer': 'เครื่องพิมพ์ของคุณ',
  'options.slots': 'จำนวนช่องเส้นพลาสติก',
  'options.slotsHint': 'CFS หนึ่งตัวใส่ได้ 4 ม้วน เลือกมากกว่านี้เมื่อต่อ CFS หลายตัวเท่านั้น',
  'options.bed': 'แผ่นรองพิมพ์',
  'options.bed.default': 'ค่าเริ่มต้นของเครื่อง',
  'options.language': 'ภาษา',
  'options.language.auto': 'อัตโนมัติ',
  'options.nozzle': 'หัวฉีดที่ติดตั้งอยู่',
  'options.family': 'ชุด preset ของเส้นพลาสติก',
  'options.family.generic': 'Generic (ปลอดภัยกับทุกยี่ห้อ)',
  'options.family.hyper': 'Creality Hyper series (เร็วกว่า)',
  'options.filamentValues': 'อุณหภูมิ พัดลม และการระบายความร้อน',
  'options.filamentValues.preset': 'ใช้ค่าจาก preset ของเครื่องคุณตามชนิดเส้น (แนะนำ)',
  'options.filamentValues.creator': 'ใช้ค่าจากโปรเจกต์ของผู้สร้าง ซึ่งตั้งไว้สำหรับเครื่องของเขา',
  'options.overflow': 'เมื่อมีสีมากกว่าจำนวนช่อง',
  'options.overflow.ask': 'ถามทุกครั้ง',
  'options.overflow.merge': 'รวมสีที่ใกล้กัน',
  'options.overflow.keep': 'เก็บไว้ทั้งหมดและเตือน',
  'options.overflow.stop': 'ไม่แปลง',
  'options.scope': 'วิธีนับจำนวนสี',
  'options.scope.plate': 'นับต่อแผ่น - มีหลายสีได้ถ้าแต่ละแผ่นใช้ไม่เกินจำนวนช่อง',
  'options.scope.project': 'นับทั้งโปรเจกต์ - แจ้งทุกครั้งที่มีสีมากกว่าจำนวนช่อง',
  'options.saved': 'บันทึกแล้ว',
  'options.convertFile': 'แปลงไฟล์',
  'options.convertFileHint': 'สำหรับไฟล์ 3MF ที่ดาวน์โหลดจาก MakerWorld มาแล้ว ไฟล์ไม่ถูกส่งออกจากเครื่องของคุณ',
  'options.drop': 'ลากไฟล์ .3mf มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์',
  'options.cancelled': 'ยกเลิกแล้ว ไม่มีไฟล์ถูกบันทึก',

  NOT_3MF: 'ไฟล์นี้ไม่ใช่โปรเจกต์ 3MF ที่อ่านได้',
  NO_PROJECT_SETTINGS: 'ไฟล์ 3MF นี้ไม่มีโปรไฟล์การพิมพ์ (ไม่พบ Metadata/project_settings.config)',
  TOO_MANY_FILAMENTS: 'โปรเจกต์นี้พิมพ์ด้วยเส้นพลาสติก {count} สี แต่เครื่องตั้งไว้ {slots} ช่อง',
  PAINT_REMAP_FAILED: 'ไม่สามารถเรียงหมายเลขสีที่ระบายไว้ใน {file} ใหม่ได้',
  NO_FILAMENT_PRESET:
    'ไม่มี preset ของ {printer} สำหรับ "{type}" ({name}) กับหัวฉีด {nozzle} มม. จึงใช้ {fallback} แทน กรุณาเลือกเส้นพลาสติกให้ถูกต้องใน {slicer} ก่อน slice',
  KEPT_TOO_MANY: 'โปรเจกต์มีเส้นพลาสติก {count} สี มากกว่าจำนวนช่อง ({slots} ช่อง) กรุณาลดจำนวนสีใน {slicer} ก่อน slice',
  MERGED_FILAMENTS: 'รวมสีเพื่อให้พอดีกับ {slots} ช่อง: {pairs}',
  LAYER_HEIGHT_CLAMPED: 'เปลี่ยนความสูงชั้นจาก {from} เป็น {to} มม. เพราะหัวฉีด {nozzle} มม. พิมพ์ได้ในช่วง {min}-{max} มม.',
  NOZZLE_UNAVAILABLE: '{printer} ไม่มี preset สำหรับหัวฉีด {wanted} มม. จึงแปลงสำหรับ {used} มม. แทน',
  BED_TYPE_REPLACED: 'เปลี่ยนแผ่นรองพิมพ์ "{source}" เป็นค่าเริ่มต้นของ {printer} คือ "{target}"',
  NOZZLE_MISMATCH: 'โปรไฟล์นี้ทำมาสำหรับหัวฉีด {source} มม. แต่แปลงสำหรับ {target} มม. กรุณาตรวจความกว้างเส้นและความสูงชั้น',
  PART_TOO_TALL: 'มีชิ้นงานสูง {height} มม. แต่ {printer} พิมพ์ได้สูงสุด {limit} มม. กรุณาย่อ ตัด หรือเปลี่ยนการวางใน {slicer}',
  PARTS_OUTSIDE_BED: 'มีชิ้นงาน {count} ชิ้นล้นเตียงของ {printer} ({bed} มม.) กรุณาย้าย ย่อ หรือจัดเรียงใหม่ใน {slicer}',
  SOURCE_BED_LARGER: 'เตียงของเครื่องต้นทาง ({sourceBed} มม.) ใหญ่กว่าของ {printer} ({targetBed} มม.) กรุณาตรวจว่าชิ้นงานวางได้ครบ',
  SOURCE_TALLER: 'เครื่องต้นทางพิมพ์ได้สูงกว่า ({source} มม.) {printer} ({target} มม.) กรุณาตรวจชิ้นงานที่สูง',
  FITS_PER_PLATE:
    'โปรเจกต์มีเส้นพลาสติก {count} สี แต่ไม่มีแผ่นใดใช้เกิน {max} สี ให้พิมพ์ทีละแผ่นและใส่สีของแผ่นนั้น',
  PROCESS_SAME_PROFILE: 'ความสูงชั้นและโปรไฟล์ "{label}" ตรงกับต้นทาง',
  PROCESS_SAME_LAYER: 'ความสูงชั้นตรงกับต้นทาง',
  PROCESS_NEAREST_LAYER: 'ความสูงชั้นใกล้ {layer} มม. ของต้นทางที่สุด',
  PROCESS_DEFAULT: 'ค่าเริ่มต้นของเครื่อง',
  LAYER_OUT_OF_RANGE: 'ค่าต้นทาง {from} มม. อยู่นอกช่วง {min}-{max} มม.',
  SPEED_LIMITED: 'ค่าต้นทาง {from} ถูกจำกัดที่ {to}',
  SKIPPED_UNKNOWN: '{slicer} ไม่มีค่านี้',
  SKIPPED_NOT_PROCESS: 'เป็นค่าของเครื่องหรือเส้นพลาสติก จึงใช้ preset ของเครื่อง',
};

const DICTIONARIES: Record<Language, Dictionary> = { en: { ...UI_ENGLISH, ...ENGLISH }, th: THAI };

export const resolveLanguage = (setting: LanguageSetting): Language =>
  setting === 'auto' ? (navigator.language.toLowerCase().startsWith('th') ? 'th' : 'en') : setting;

let current: Language = resolveLanguage('auto');
const listeners = new Set<() => void>();

export const currentLanguage = () => current;

/** Loads the saved language and keeps following it; `onChange` runs after each switch. */
export async function initLanguage(onChange?: () => void): Promise<void> {
  if (onChange) listeners.add(onChange);
  current = resolveLanguage((await loadSettings()).language);
  chrome.storage.onChanged.addListener((changes) => {
    if (!changes.language) return;
    current = resolveLanguage(changes.language.newValue as LanguageSetting);
    listeners.forEach((listener) => listener());
  });
}

/** An interface string in the current language. */
export const t = (key: UiKey, params: MessageParams = {}) => fillTemplate(DICTIONARIES[current][key], params);

/** A converter message in the current language. */
export const tm = (message: Message) => fillTemplate(DICTIONARIES[current][message.code], message.params);

/** A converter error in the current language; other errors keep their own text. */
/** An adjustment the U1 engine made, in the interface language when it is one we know. */
export function u1ActionText(action: { id: string; reason: string }): string {
  const key = `u1.action.${action.id}`;
  return key in UI_ENGLISH ? t(key as UiKey) : action.reason;
}

// The engine only gives these as English sentences, some with a number in them.
const U1_WARNINGS: [RegExp, UiKey][] = [
  [/^Variable layer height is not supported/, 'u1.warning.tree-variable'],
  [/^Multi-plate positioning was skipped because/, 'u1.warning.plate-positioning-skipped'],
  [/^Multi-plate positioning found (\d+)/, 'u1.warning.plate-unlinked'],
  [/^Multi-plate positioning skipped (\d+)/, 'u1.warning.plate-skipped'],
  [/^Filament flow limits could not be read/, 'u1.warning.flow-limit-lost'],
];

/** A problem the U1 engine reported; one we have no translation for stays in English. */
export function u1WarningText(warning: string): string {
  for (const [pattern, key] of U1_WARNINGS) {
    const match = warning.match(pattern);
    if (match) return t(key, { count: match[1] ?? '' });
  }
  return warning;
}

export function errorText(error: unknown): string {
  const { code, params } = (error ?? {}) as { code?: string; params?: MessageParams };
  if (code && code in ENGLISH) return fillTemplate(DICTIONARIES[current][code as MessageCode], params ?? {});
  return error instanceof Error ? error.message : String(error);
}
