// Edits to the XML parts of a 3MF package. They are done on the text so the rest of
// each file (and its exact formatting) is carried over untouched.
import { FILAMENT_REFERENCE_KEYS } from './settings';
import type { AppInfo, ConfigValue } from './types';

export interface Bed {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

/** Bounding box of a `printable_area` such as ["0x0","256x0","256x256","0x256"]. */
export function bedFromPrintableArea(area: ConfigValue | undefined): Bed | null {
  const points = [area ?? []]
    .flat()
    .flatMap((p) => p.split(','))
    .map((p) => p.split('x').map(Number))
    .filter((p): p is [number, number] => p.length === 2 && p.every(Number.isFinite));
  if (points.length < 3) return null;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const bed = { minX: Math.min(...xs), minY: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  return bed.width > 0 && bed.height > 0 ? bed : null;
}

// Slicers of this family lay plates out on a grid one bed plus a fifth of a bed apart.
export const PLATE_GRID_FACTOR = 1.2;

const trimNumber = (n: number) => String(parseFloat(n.toFixed(6)));

/**
 * Moves every build item from the source printer's plate grid onto the target's.
 * An item keeps its offset from the centre of its plate, so the creator's arrangement
 * survives; rotation, scale and Z are not touched.
 */
export function relocateBuildItems(modelXml: string, source: Bed, target: Bed): { xml: string; moved: number } {
  const centre = (bed: Bed) => ({ x: bed.minX + bed.width / 2, y: bed.minY + bed.height / 2 });
  const from = centre(source);
  const to = centre(target);
  const stepX = source.width * PLATE_GRID_FACTOR;
  const stepY = source.height * PLATE_GRID_FACTOR;

  const buildStart = modelXml.indexOf('<build');
  if (buildStart < 0) return { xml: modelXml, moved: 0 };
  let moved = 0;
  const build = modelXml.slice(buildStart).replace(/(<item\b[^>]*?\btransform=")([^"]+)(")/g, (all, head: string, transform: string, tail: string) => {
    const m = transform.trim().split(/\s+/).map(Number);
    if (m.length !== 12 || !m.every(Number.isFinite)) return all;
    const column = Math.round((m[9]! - from.x) / stepX);
    // Plates run left to right, then downwards (towards negative Y).
    const row = Math.round((from.y - m[10]!) / stepY);
    const dx = to.x - from.x + column * (target.width - source.width) * PLATE_GRID_FACTOR;
    const dy = to.y - from.y - row * (target.height - source.height) * PLATE_GRID_FACTOR;
    if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return all;
    m[9] = m[9]! + dx;
    m[10] = m[10]! + dy;
    moved++;
    return head + m.map(trimNumber).join(' ') + tail;
  });
  return { xml: modelXml.slice(0, buildStart) + build, moved };
}

/** Application string Creality Print writes, and looks for to recognise its own projects. */
export const applicationTag = (app: AppInfo) => `Creality_Print V${app.appVersion} ${app.appStage}`.trim();

export function readApplication(modelXml: string): string {
  return modelXml.match(/<metadata name="Application">([^<]*)<\/metadata>/)?.[1] ?? '';
}

export function setApplication(modelXml: string, application: string): string {
  const tag = `<metadata name="Application">${application}</metadata>`;
  if (/<metadata name="Application">/.test(modelXml)) {
    return modelXml.replace(/<metadata name="Application">[^<]*<\/metadata>/, tag);
  }
  return modelXml.replace(/(<model\b[^>]*>)/, `$1\n <metadata name="Application">${application}</metadata>`);
}

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export function crealityConfigXml(app: AppInfo, now: Date): string {
  const entries: [string, string][] = [
    ['Company', 'Creality'],
    ['Application', 'Creality_Print'],
    ['AppVersion', app.appVersion],
    ['AppStage', app.appStage],
    ['FileVersion', '1.0'],
    ['FileType', 'Undefined'],
    ['ProfileVersion', app.profileVersion],
    ['CreationDate', isoDate(now)],
  ];
  const lines = entries.map(([key, value]) => `    <metadata key="${key}" value="${value}"/>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${lines.join('\n')}\n</config>\n`;
}

export function sliceInfoXml(app: AppInfo): string {
  const [major = '0', minor = '0', patch = '0', build = '0'] = app.appVersion.split('.');
  const version = [major, minor, patch].map((part) => part.padStart(2, '0')).concat(build).join('.');
  return `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <header>
    <header_item key="X-CX-Client-Type" value="creality_print"/>
    <header_item key="X-CX-Client-Version" value="${version}"/>
  </header>
</config>
`;
}

const SLOT_KEYS = ['extruder', ...FILAMENT_REFERENCE_KEYS].join('|');
const SLOT_METADATA = new RegExp(`(<metadata key="(?:${SLOT_KEYS})" value=")(\\d+)(")`, 'g');
// Per-plate data that only means something for the Bambu printer the project came from.
const PLATE_ONLY_BAMBU = /^[ \t]*<metadata key="(?:filament_map_mode|filament_maps|filament_volume_maps|gcode_file)" value="[^"]*"\/>\r?\n/gm;

/** Filament slots that objects, parts and per-object settings point at. */
export function slotsUsedInModelSettings(xml: string): Set<number> {
  const used = new Set<number>();
  for (const match of xml.matchAll(SLOT_METADATA)) {
    const slot = Number(match[2]);
    if (slot > 0) used.add(slot);
  }
  return used;
}

/** Filament slots each object points at, keyed by object id. */
export function slotsByObject(xml: string): Map<number, Set<number>> {
  const result = new Map<number, Set<number>>();
  for (const [, id, block] of xml.matchAll(/<object id="(\d+)">([\s\S]*?)<\/object>/g)) {
    result.set(Number(id), slotsUsedInModelSettings(block!));
  }
  return result;
}

/** Object ids placed on each plate, in plate order. */
export function objectsByPlate(xml: string): number[][] {
  return [...xml.matchAll(/<plate>([\s\S]*?)<\/plate>/g)].map((plate) =>
    [...plate[1]!.matchAll(/key="object_id" value="(\d+)"/g)].map((m) => Number(m[1])),
  );
}

/** The plates that hold objects, by the id other files use for them. */
export function platesWithObjects(xml: string): { id: number; objects: number[] }[] {
  return [...xml.matchAll(/<plate>([\s\S]*?)<\/plate>/g)]
    .map((plate, index) => ({
      id: Number(plate[1]!.match(/key="plater_id" value="(\d+)"/)?.[1] ?? index + 1),
      objects: [...plate[1]!.matchAll(/key="object_id" value="(\d+)"/g)].map((m) => Number(m[1])),
    }))
    .filter((plate) => plate.objects.length > 0);
}

// CustomGCode::Type in the slicer: only a tool change prints with the filament it names.
// A colour change or pause merely records the filament that is active at that height.
const TOOL_CHANGE_TYPE = '2';
const isToolChange = (layerTag: string) => {
  const type = layerTag.match(/\btype="(\d+)"/)?.[1];
  // Projects from old slicers have no type and say what the layer does in its G-code.
  return type === undefined ? /\bgcode="tool_change"/.test(layerTag) : type === TOOL_CHANGE_TYPE;
};
const layerExtruder = (layerTag: string) => Number(layerTag.match(/\bextruder="(\d+)"/)?.[1] ?? 0);

/** Filaments that height changes switch to on each plate, keyed by plate id. */
export function toolChangesByPlate(xml: string): Map<number, Set<number>> {
  const result = new Map<number, Set<number>>();
  for (const [, block] of xml.matchAll(/<plate>([\s\S]*?)<\/plate>/g)) {
    const id = Number(block!.match(/<plate_info\b[^>]*\bid="(\d+)"/)?.[1] ?? 0);
    const slots = result.get(id) ?? new Set<number>();
    for (const [tag] of block!.matchAll(/<layer\b[^>]*>/g)) {
      if (isToolChange(tag) && layerExtruder(tag) > 0) slots.add(layerExtruder(tag));
    }
    result.set(id, slots);
  }
  return result;
}

/**
 * Points height changes at the renumbered filaments. A pause may name a filament that was
 * dropped because nothing prints with it; the slicer still needs one that exists.
 */
export function rewriteLayerChanges(xml: string, slotMap: Record<number, number>, colourOf: (slot: number) => string | undefined): string {
  return xml.replace(/<layer\b[^>]*>/g, (tag) => {
    const slot = layerExtruder(tag);
    if (slot <= 0) return tag;
    const mapped = slotMap[slot] ?? 1;
    const renumbered = tag.replace(/\bextruder="\d+"/, `extruder="${mapped}"`);
    const colour = colourOf(mapped);
    return isToolChange(tag) && colour ? renumbered.replace(/\bcolor="[^"]*"/, `color="${colour}"`) : renumbered;
  });
}

const RANGE_SLOT_OPTION = new RegExp(`(<option\\b[^>]*\\bopt_key="(?:${SLOT_KEYS})"[^>]*>)\\s*(\\d+)\\s*(</option>)`, 'g');

/** Filament slots that height ranges print with. */
export function slotsInLayerRanges(xml: string): Set<number> {
  const used = new Set<number>();
  for (const match of xml.matchAll(RANGE_SLOT_OPTION)) {
    const slot = Number(match[2]);
    if (slot > 0) used.add(slot);
  }
  return used;
}

export function rewriteLayerRanges(xml: string, slotMap: Record<number, number>): string {
  return xml.replace(RANGE_SLOT_OPTION, (_all, head: string, slot: string, tail: string) => head + (slotMap[Number(slot)] ?? slot) + tail);
}

/** Model files each object of the root model is built from, keyed by object id. */
export function componentFilesByObject(rootModelXml: string): Map<number, string[]> {
  const result = new Map<number, string[]>();
  for (const [, id, block] of rootModelXml.matchAll(/<object id="(\d+)"[^>]*>([\s\S]*?)<\/object>/g)) {
    result.set(Number(id), [...block!.matchAll(/p:path="\/?([^"]+)"/g)].map((m) => m[1]!));
  }
  return result;
}

export function rewriteModelSettings(xml: string, slotMap: Record<number, number>): string {
  return xml
    .replace(PLATE_ONLY_BAMBU, '')
    .replace(SLOT_METADATA, (_all, head: string, slot: string, tail: string) => head + (slotMap[Number(slot)] ?? slot) + tail);
}

export const countPlates = (modelSettingsXml: string) => (modelSettingsXml.match(/<plate>/g) ?? []).length;

/** Slice results and Bambu-only bookkeeping that must not follow the project to another printer. */
export function isDroppedEntry(name: string): boolean {
  return (
    /^Metadata\/plate_\d+\.(gcode|gcode\.md5|json)$/i.test(name) ||
    name === 'Metadata/filament_sequence.json' ||
    name === 'Metadata/_rels/model_settings.config.rels'
  );
}
