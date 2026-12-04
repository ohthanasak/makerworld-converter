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
  'report.u1TooManyFilaments': 'One plate in this project needs {count} filaments and the U1 has 4 toolheads. Reduce its colours in Snapmaker Orca before slicing.',
  'options.u1Hint': 'The file opens in Snapmaker Orca. The U1 uses its four toolheads and its default build plate; the slot and plate settings apply to Creality printers only.',
  'overflow.title': 'This project uses {count} filaments',
  'overflow.question': 'Your printer is set up for {slots}. What should happen to the extra ones?',
  'overflow.questionPlate': 'Your printer is set up for {slots}, and one plate alone needs {max}. What should happen to the extra ones?',
  'overflow.mergePreview': 'Merging would print these with their closest match:',
  'overflow.merge': 'Merge closest colours',
  'overflow.keep': 'Keep all {count}',
  'overflow.cancel': 'Cancel',
  'options.title': 'Amby MakerWorld Converter',
  'options.settings': 'Settings',
  'options.group.printer': 'Printer',
  'options.group.conversion': 'Conversion',
  'options.footer': 'Everything is converted on your computer; nothing is uploaded',
  'options.developer': 'Developed by Ambside',
  'options.feedback': 'Report a bug or suggest a feature',
  'error.report': 'Report this problem on GitHub',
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
  'report.u1TooManyFilaments': 'มี plate หนึ่งในโปรเจกต์นี้ที่ใช้เส้นพลาสติก {count} สี แต่ U1 มี 4 หัวพิมพ์ กรุณาลดสีของ plate นั้นใน Snapmaker Orca ก่อน slice',
  'options.u1Hint': 'ไฟล์จะเปิดใน Snapmaker Orca โดย U1 ใช้หัวพิมพ์ 4 หัวและแผ่นรองพิมพ์ค่าเริ่มต้นของเครื่อง ส่วนการตั้งจำนวนช่องและแผ่นรองพิมพ์ใช้กับเครื่อง Creality เท่านั้น',
  'overflow.title': 'โปรเจกต์นี้ใช้เส้นพลาสติก {count} สี',
  'overflow.question': 'เครื่องของคุณตั้งไว้ {slots} ช่อง จะทำอย่างไรกับสีที่เกิน?',
  'overflow.questionPlate': 'เครื่องของคุณตั้งไว้ {slots} ช่อง แต่มีแผ่นเดียวที่ต้องใช้ถึง {max} สี จะทำอย่างไรกับสีที่เกิน?',
  'overflow.mergePreview': 'ถ้ารวมสี สีเหล่านี้จะพิมพ์ด้วยสีที่ใกล้ที่สุดแทน:',
  'overflow.merge': 'รวมสีที่ใกล้กัน',
  'overflow.keep': 'เก็บไว้ทั้ง {count} สี',
  'overflow.cancel': 'ยกเลิก',
  'options.title': 'Amby MakerWorld Converter',
  'options.settings': 'การตั้งค่า',
  'options.group.printer': 'เครื่องพิมพ์',
  'options.group.conversion': 'การแปลง',
  'options.footer': 'แปลงไฟล์ในเครื่องของคุณทั้งหมด ไม่มีการอัปโหลด',
  'options.developer': 'พัฒนาโดย Ambside',
  'options.feedback': 'แจ้งปัญหาหรือขอฟีเจอร์',
  'error.report': 'แจ้งปัญหานี้บน GitHub',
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
export function errorText(error: unknown): string {
  const { code, params } = (error ?? {}) as { code?: string; params?: MessageParams };
  if (code && code in ENGLISH) return fillTemplate(DICTIONARIES[current][code as MessageCode], params ?? {});
  return error instanceof Error ? error.message : String(error);
}
