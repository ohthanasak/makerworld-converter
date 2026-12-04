import { convertWithPrompts, nozzleFor, printerLabel, printers, saveFile } from './flow';
import { currentLanguage, initLanguage, t, type UiKey } from './i18n';
import { loadSettings, saveSettings, type Settings } from './storage';
import { isU1 } from './u1';
import { STYLE, askOverflowIn, errorHtml, reportHtml } from './view';

document.head.append(Object.assign(document.createElement('style'), { textContent: STYLE }));

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const result = byId<HTMLElement>('result');
const saved = byId<HTMLElement>('saved');
let toastTimer = 0;

// --- language ---

function applyLanguage() {
  document.documentElement.lang = currentLanguage();
  document.title = t('options.title');
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n as UiKey);
  });
  const printerOptions = byId<HTMLSelectElement>('printer').options;
  printers.forEach((p, i) => printerOptions[i] && (printerOptions[i].textContent = printerLabel(p)));
}

// --- settings ---

const fields: (keyof Settings)[] = ['language', 'printer', 'nozzle', 'slots', 'bedType', 'filamentFamily', 'filamentValues', 'overflow', 'overflowScope'];

const option = (value: string, label: string) => Object.assign(document.createElement('option'), { value, textContent: label });

/** Offers the nozzles the chosen printer has presets for; returns the one now selected. */
function fillNozzles(printerId: string, wanted: string): string {
  const printer = printers.find((p) => p.id === printerId) ?? printers[0]!;
  const select = byId<HTMLSelectElement>('nozzle');
  select.replaceChildren(...printer.nozzles.map((nozzle) => option(nozzle, `${nozzle} mm`)));
  select.value = nozzleFor(printer.id, wanted);
  return select.value;
}

/** These only apply to Creality printers; the U1 always uses its four toolheads and its own plate. */
function showFieldsFor(printerId: string) {
  const u1 = isU1(printerId);
  document.querySelectorAll<HTMLElement>('[data-creality-only]').forEach((element) => (element.hidden = u1));
  byId<HTMLElement>('u1-hint').hidden = !u1;
}

async function start() {
  await initLanguage(applyLanguage);
  applyLanguage();
  const settings = await loadSettings();
  byId<HTMLSelectElement>('printer').replaceChildren(...printers.map((p) => option(p.id, printerLabel(p))));
  fillNozzles(settings.printer, settings.nozzle);
  showFieldsFor(settings.printer);

  for (const field of fields) {
    const select = byId<HTMLSelectElement>(field);
    if (field !== 'nozzle') select.value = String(settings[field]);
    select.addEventListener('change', async () => {
      const changes: Record<string, string> = { [field]: select.value };
      // A different printer may not have the nozzle that was selected before.
      if (field === 'printer') {
        changes.nozzle = fillNozzles(select.value, byId<HTMLSelectElement>('nozzle').value);
        showFieldsFor(select.value);
      }
      await saveSettings(changes);
      saved.textContent = t('options.saved');
      saved.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => saved.classList.remove('show'), 1400);
    });
  }
  // The button on MakerWorld can change the printer while this page stays open.
  chrome.storage.onChanged.addListener((changes) => {
    const printer = byId<HTMLSelectElement>('printer');
    if (changes.printer) {
      printer.value = changes.printer.newValue as string;
      showFieldsFor(printer.value);
    }
    if (changes.printer || changes.nozzle) {
      fillNozzles(printer.value, (changes.nozzle?.newValue as string | undefined) ?? byId<HTMLSelectElement>('nozzle').value);
    }
  });
  byId<HTMLElement>('version').textContent = `v${chrome.runtime.getManifest().version}`;
  showWelcome();
}

/** The first-run greeting; the background worker opens this page with ?welcome=1. */
function showWelcome() {
  if (!new URLSearchParams(location.search).has('welcome')) return;
  const welcome = byId<HTMLElement>('welcome');
  const printer = byId<HTMLSelectElement>('printer');
  const finish = () => {
    welcome.hidden = true;
    printer.classList.remove('highlight');
    // A reload should not greet the user again.
    history.replaceState(null, '', location.pathname);
  };
  welcome.hidden = false;
  printer.classList.add('highlight');
  byId<HTMLButtonElement>('welcome-dismiss').addEventListener('click', finish, { once: true });
  printer.addEventListener('change', () => printer.classList.remove('highlight'), { once: true });
}
void start();

// --- converting a local file ---

async function convertFile(file: File) {
  result.textContent = t('status.converting');
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const converted = await convertWithPrompts(bytes, file.name, (analysis) => askOverflowIn(result, analysis));
    if (!converted) {
      result.textContent = t('options.cancelled');
      return;
    }
    await saveFile(converted.data, converted.fileName);
    result.innerHTML = reportHtml(converted);
  } catch (error) {
    console.info('[MakerWorld Converter]', error);
    result.innerHTML = errorHtml(error);
  }
}

const drop = byId<HTMLElement>('drop');
const input = byId<HTMLInputElement>('file');

drop.addEventListener('click', () => input.click());
drop.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    input.click();
  }
});
input.addEventListener('change', () => {
  const file = input.files?.[0];
  if (file) void convertFile(file);
  input.value = '';
});
for (const type of ['dragenter', 'dragover']) {
  drop.addEventListener(type, (event) => {
    event.preventDefault();
    drop.classList.add('over');
  });
}
for (const type of ['dragleave', 'drop']) {
  drop.addEventListener(type, (event) => {
    event.preventDefault();
    drop.classList.remove('over');
  });
}
drop.addEventListener('drop', (event) => {
  const file = event.dataTransfer?.files[0];
  if (file) void convertFile(file);
});
