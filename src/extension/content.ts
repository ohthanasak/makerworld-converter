// Adds a "Convert for <printer>" button to MakerWorld model pages, under MakerWorld's
// own download button. The download itself goes through MakerWorld's "Download 3MF".
import { convertWithPrompts, openSettings, printerName, saveFile } from './flow';
import { fileNameFromPath, modelNameFromTitle } from './names';
import { loadSettings } from './storage';
import { initLanguage, t } from './i18n';
import { CHANNEL, type FromPage, type ToPage } from './messages';
import { BRAND_GRADIENT, STYLE, askOverflowIn, errorHtml, escapeHtml, reportHtml } from './view';

const CAPTURE_TIMEOUT_MS = 60_000;
// If MakerWorld has not answered by then, the automatic click probably found nothing.
const HINT_AFTER_MS = 2500;

const isModelPage = () => /\/models\/\d+/.test(location.pathname);
const toPage = (message: ToPage) => window.postMessage({ channel: CHANNEL, ...message }, location.origin);

// --- the button and its panel, isolated from the page's styles ---

const host = document.createElement('div');
host.id = 'makerworld-converter';
const shadow = host.attachShadow({ mode: 'open' });
shadow.innerHTML = `
  <style>${STYLE}
    /* Floating: the fallback when MakerWorld's download button cannot be found. */
    :host { position: fixed; right: 20px; bottom: 20px; z-index: 2147483000; }
    .dock { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
    .panel { width: 340px; max-height: 70vh; overflow: auto; box-sizing: border-box; }
    .fab { border: 0; border-radius: 999px; background: ${BRAND_GRADIENT}; color: #fff; font-weight: 600; padding: 11px 18px; box-shadow: 0 6px 18px rgba(15, 23, 42, .28); }
    /* Inline: a full-width button right under MakerWorld's own. */
    :host([data-mode="inline"]) { position: static; display: block; margin-top: 12px; }
    :host([data-mode="inline"]) .dock { flex-direction: column-reverse; align-items: stretch; }
    :host([data-mode="inline"]) .panel { width: 100%; box-shadow: none; }
    :host([data-mode="inline"]) .fab { border-radius: 8px; padding: 14px 18px; font-size: 16px; box-shadow: none; }
    .fab[disabled] { opacity: .75; cursor: progress; }
    .bar { display: flex; align-items: stretch; gap: 8px; }
    .bar .fab { flex: 1; }
    /* The settings button: same height as the convert button, quiet next to it. */
    .gear { flex: none; display: grid; place-items: center; width: 44px; padding: 0; border-radius: 999px; color: #0b63f6; border: 1px solid #cfe0fb; background: #f2f7ff; box-shadow: 0 6px 18px rgba(15, 23, 42, .18); }
    .gear svg { width: 20px; height: 20px; }
    :host([data-mode="inline"]) .gear { width: 52px; border-radius: 8px; box-shadow: none; }
    .settings-link { margin-top: 8px; padding: 0; border: 0; background: none; color: #0b63f6; font-weight: 600; text-decoration: underline; }
    .close { float: right; border: 0; padding: 0 4px; font-size: 16px; line-height: 1; color: #667085; }
  </style>
  <div class="dock">
    <div class="card panel" hidden><button class="close">&times;</button><div class="body"></div></div>
    <div class="bar">
      <button class="fab"></button>
      <button class="gear">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
        </svg>
      </button>
    </div>
  </div>`;
const fab = shadow.querySelector<HTMLButtonElement>('.fab')!;
const panel = shadow.querySelector<HTMLElement>('.panel')!;
const body = shadow.querySelector<HTMLElement>('.body')!;
const closeButton = shadow.querySelector<HTMLButtonElement>('.close')!;
const gear = shadow.querySelector<HTMLButtonElement>('.gear')!;
gear.addEventListener('click', openSettings);
// Reports end with a "change settings" link; it is re-created with every report.
shadow.addEventListener('click', (event) => {
  if ((event.target as Element | null)?.closest?.('[data-open-settings]')) openSettings();
});

// The button names the printer chosen in the settings.
let selectedPrinter = printerName('');

function applyLanguage() {
  fab.textContent = t('button.convert', { printer: selectedPrinter });
  closeButton.title = t('panel.close');
  gear.title = t('button.settings');
  gear.setAttribute('aria-label', t('button.settings'));
}
applyLanguage();
// A message already on screen stays in the language it was written in.
void initLanguage(applyLanguage).then(applyLanguage);

async function syncPrinter() {
  selectedPrinter = printerName((await loadSettings()).printer);
  applyLanguage();
}
void syncPrinter();
chrome.storage.onChanged.addListener((changes) => {
  if (changes.printer) void syncPrinter();
});

function show(html: string) {
  body.innerHTML = html;
  panel.hidden = false;
}

const status = (text: string) => show(`<p>${escapeHtml(text)}</p>`);

closeButton.addEventListener('click', () => (panel.hidden = true));

// --- getting the 3MF out of MakerWorld ---

type Capture = Extract<FromPage, { type: 'captured' | 'link' }>;

function waitForCapture(): Promise<Capture> {
  return new Promise((resolve, reject) => {
    const seen: string[] = [];
    const timeoutMessage = () => {
      const requests = seen.length
        ? t('error.requestsSeen', { urls: [...new Set(seen)].slice(-8).join(' , ') })
        : t('error.noRequests');
      return `${t('error.noDownload')} ${requests}`;
    };
    const finish = (settle: () => void) => {
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      settle();
    };
    const onMessage = (event: MessageEvent<FromPage & { channel?: string }>) => {
      if (event.source !== window || event.data?.channel !== CHANNEL) return;
      const message = event.data;
      if (message.type === 'request-seen') seen.push(message.url);
      if (message.type === 'captured' || message.type === 'link') finish(() => resolve(message));
      if (message.type === 'capture-failed') {
        const reason = message.status ? t('error.httpStatus', { status: message.status }) : (message.reason ?? '');
        finish(() => reject(new Error(t('error.notDelivered', { reason }))));
      }
    };
    const timer = setTimeout(
      () => finish(() => reject(new Error(timeoutMessage()))),
      CAPTURE_TIMEOUT_MS,
    );
    window.addEventListener('message', onMessage);
  });
}

/** Presses MakerWorld's own "Download 3MF" control if one is currently on screen. */
function clickNativeDownload(): boolean {
  const candidates = [...document.querySelectorAll<HTMLElement>('button, a, [role="button"], [role="menuitem"], li, span, div')].filter((el) => {
    if (host.contains(el) || el.children.length > 2) return false;
    const text = el.textContent?.trim() ?? '';
    return text.length <= 40 && /\b3mf\b/i.test(text) && el.getClientRects().length > 0;
  });
  // The innermost match is the control itself rather than a wrapper around it.
  const target = candidates.find((el) => !candidates.some((other) => other !== el && el.contains(other)));
  target?.click();
  return target !== undefined;
}

const isZip = (bytes: Uint8Array) => bytes[0] === 0x50 && bytes[1] === 0x4b;

interface Downloaded {
  bytes: Uint8Array;
  /** File name the server suggested, if it gave a meaningful one. */
  name: string | null;
}

/** Pulls `filename="..."` (or the UTF-8 `filename*=`) out of a Content-Disposition value. */
function dispositionFileName(disposition: string | null): string | null {
  if (!disposition) return null;
  const encoded = disposition.match(/filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i)?.[1];
  const plain = disposition.match(/filename\s*=\s*"?([^";]+)"?/i)?.[1];
  try {
    return (encoded ? decodeURIComponent(encoded.trim()) : plain?.trim()) || null;
  } catch {
    return plain?.trim() || null;
  }
}

// Storage keys such as "d6429b2a-bf07-4bb1-a04f-7b760a3943a8.3mf" say nothing to the user.
const isOpaqueName = (name: string) => /^[0-9a-f-]{16,}(\.3mf)?$/i.test(name);

async function download(url: string): Promise<Downloaded> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(t('error.httpStatus', { status: response.status }));
  const parsed = new URL(url, location.href);
  const candidates = [
    dispositionFileName(response.headers.get('content-disposition')),
    // Signed storage links often carry the intended file name as a query parameter.
    dispositionFileName(parsed.searchParams.get('response-content-disposition')),
    fileNameFromPath(parsed.pathname),
  ];
  const name = candidates.find((c): c is string => !!c && /\.3mf$/i.test(c) && !isOpaqueName(c)) ?? null;
  return { bytes: new Uint8Array(await response.arrayBuffer()), name };
}

/** MakerWorld answers with a small JSON pointing at the real file; follow it. */
async function resolveFile(capture: Capture): Promise<{ bytes: Uint8Array; name: string }> {
  const pageName = modelNameFromTitle(document.title);
  if (capture.type === 'link') {
    const file = await download(capture.url);
    return { bytes: file.bytes, name: file.name ?? pageName };
  }
  const direct = new Uint8Array(capture.body);
  if (isZip(direct)) return { bytes: direct, name: pageName };

  let info: Record<string, unknown>;
  try {
    info = JSON.parse(new TextDecoder().decode(direct));
  } catch {
    throw new Error(t('error.notAFile'));
  }
  const url = [info.url, info.downloadUrl, info.download_url, info.fileUrl, info.file_url].find((v): v is string => typeof v === 'string');
  if (!url || !/^https:\/\//i.test(url)) {
    throw new Error(t('error.noLink'));
  }
  return { bytes: (await download(url)).bytes, name: typeof info.name === 'string' && info.name ? info.name : pageName };
}

// --- the flow behind the button ---

let busy = false;

async function run() {
  if (busy) return;
  busy = true;
  fab.disabled = true;
  try {
    status(t('status.asking'));
    const capture = waitForCapture();
    toPage({ type: 'arm' });
    const clicked = clickNativeDownload();
    const hint = setTimeout(
      () => status(t('status.clickDownload')),
      clicked ? HINT_AFTER_MS : 0,
    );
    const captured = await capture.finally(() => clearTimeout(hint));

    status(t('status.downloading'));
    const { bytes, name } = await resolveFile(captured);

    status(t('status.converting'));
    const result = await convertWithPrompts(bytes, name, (analysis) => {
      panel.hidden = false;
      return askOverflowIn(body, analysis);
    });
    if (!result) {
      status(t('status.cancelled'));
      return;
    }
    await saveFile(result.data, result.fileName);
    show(reportHtml(result) + `<button class="settings-link" data-open-settings>${escapeHtml(t('report.changeSettings'))}</button>`);
  } catch (error) {
    // The panel tells the user; console.error would also flag the extension as broken in chrome://extensions.
    console.info('[MakerWorld Converter]', error);
    show(errorHtml(error));
  } finally {
    toPage({ type: 'disarm' });
    fab.disabled = false;
    busy = false;
  }
}

fab.addEventListener('click', run);

// The tallest a one-line button bar gets; anything taller is a container around it.
const MAX_BUTTON_BAR_HEIGHT = 90;

/** MakerWorld's main download bar ("Download 3MF" / "Open in Bambu Studio" plus its arrow). */
function findDownloadBar(): HTMLElement | null {
  const labels = [...document.querySelectorAll<HTMLElement>('button, a, [role="button"], span, div')].filter((el) => {
    if (host.contains(el) || el.children.length > 2) return false;
    const text = el.textContent?.trim() ?? '';
    return text.length <= 40 && /\b3mf\b|bambu studio/i.test(text) && el.getClientRects().length > 0;
  });
  // Responsive layouts keep hidden copies; the widest visible label is the real button.
  const label = labels.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
  if (!label) return null;

  // Climb to the whole bar: the widest ancestor that is still one button row high.
  let bar = label;
  while (bar.parentElement && bar.parentElement.getBoundingClientRect().height <= MAX_BUTTON_BAR_HEIGHT) bar = bar.parentElement;
  return bar.getBoundingClientRect().height <= MAX_BUTTON_BAR_HEIGHT ? bar : null;
}

// MakerWorld is a single-page app that re-renders freely: keep the button on model
// pages only, and put it back under the download bar whenever it gets displaced.
function syncVisibility() {
  if (busy) return;
  if (!isModelPage()) {
    host.remove();
    return;
  }
  const bar = findDownloadBar();
  if (bar) {
    host.dataset.mode = 'inline';
    if (bar.nextElementSibling !== host) bar.after(host);
  } else if (!host.isConnected || host.dataset.mode === 'inline') {
    host.dataset.mode = 'floating';
    document.documentElement.append(host);
  }
}
syncVisibility();
setInterval(syncVisibility, 1000);
