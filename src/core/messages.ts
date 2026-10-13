// Everything the converter tells the user is a code plus parameters, so a UI can show
// it in any language. The English wording lives here and travels along as `text`.

export const ENGLISH = {
  // errors
  NOT_3MF: 'The file is not a readable 3MF project.',
  NO_PROJECT_SETTINGS: 'The 3MF has no print profile in it (Metadata/project_settings.config is missing).',
  TOO_MANY_FILAMENTS: 'This project prints with {count} filaments, but the printer is set up for {slots}.',
  PAINT_REMAP_FAILED: 'Multi-colour painting in {file} could not be renumbered.',
  // warnings
  NO_FILAMENT_PRESET:
    'No {printer} preset for "{type}" ({name}) on a {nozzle} mm nozzle; using {fallback}. Pick the right filament in Creality Print before slicing.',
  KEPT_TOO_MANY: 'The project keeps {count} filaments, more than the {slots} filament slots. Reduce them in Creality Print before slicing.',
  MERGED_FILAMENTS: 'Merged filaments to fit the {slots} filament slots: {pairs}.',
  LAYER_HEIGHT_CLAMPED: 'Layer height changed from {from} to {to} mm: the {nozzle} mm nozzle prints {min}-{max} mm.',
  NOZZLE_UNAVAILABLE: 'The {printer} has no {wanted} mm nozzle preset; converted for {used} mm instead.',
  BED_TYPE_REPLACED: 'Build plate "{source}" replaced by the {printer} default, "{target}".',
  NOZZLE_MISMATCH: 'The profile was made for a {source} mm nozzle; converting for {target} mm. Check line widths and layer height.',
  PART_TOO_TALL: 'A part is {height} mm tall, but the {printer} prints up to {limit} mm. Scale, cut or re-orient it in Creality Print.',
  PARTS_OUTSIDE_BED: '{count} part(s) reach beyond the {printer} bed ({bed} mm). Move, scale or re-arrange them in Creality Print.',
  SOURCE_BED_LARGER: 'The source bed ({sourceBed} mm) is larger than the {printer} bed ({targetBed} mm); check that everything fits.',
  SOURCE_TALLER: 'The source printer is taller ({source} mm) than the {printer} ({target} mm); check tall parts.',
  // notes
  FITS_PER_PLATE:
    "The project has {count} filaments, but no plate uses more than {max}. Print one plate at a time and load that plate's filaments.",
  // why a process preset was chosen
  PROCESS_SAME_PROFILE: 'same layer height and "{label}" profile as the source',
  PROCESS_SAME_LAYER: 'same layer height as the source',
  PROCESS_NEAREST_LAYER: "nearest layer height to the source's {layer} mm",
  PROCESS_DEFAULT: 'printer default',
  // remarks on a single setting
  LAYER_OUT_OF_RANGE: 'source {from} mm is outside {min}-{max} mm',
  SPEED_LIMITED: 'source {from} limited to {to}',
  SKIPPED_UNKNOWN: 'not a Creality Print setting',
  SKIPPED_NOT_PROCESS: "printer or filament setting; the printer's own preset is used",
} as const;

export type MessageCode = keyof typeof ENGLISH;
export type MessageParams = Record<string, string | number>;

export interface Message {
  code: MessageCode;
  params: MessageParams;
  /** The message in English, for logs, the command line and tests. */
  text: string;
}

/** Fills `{name}` placeholders; unknown ones are left visible rather than dropped. */
export const fillTemplate = (template: string, params: MessageParams) =>
  template.replace(/\{(\w+)\}/g, (placeholder, name: string) => (name in params ? String(params[name]) : placeholder));

export const message = (code: MessageCode, params: MessageParams = {}): Message => ({
  code,
  params,
  text: fillTemplate(ENGLISH[code], params),
});
