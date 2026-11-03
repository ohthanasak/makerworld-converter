// Runs in the page's own JavaScript world. MakerWorld's download request carries the
// user's session, so instead of rebuilding it we let the page make it and copy the answer.
// Nothing here reads cookies or tokens.
import { CHANNEL, type FromPage, type ToPage } from './messages';

const DOWNLOAD_MARKER = 'f3mf';
// Keep swallowing the page's own file download for a moment after the capture.
const BLOCK_AFTER_CAPTURE_MS = 4000;

let armed = false;
let blockDownloadsUntil = 0;
// Each conversion is one run. A response from an earlier run that timed out must not be
// taken for this run's file: it could be a different model or print profile.
let run = 0;

const send = (message: FromPage, transfer: Transferable[] = []) =>
  window.postMessage({ channel: CHANNEL, ...message }, location.origin, transfer);

/** Origin and path only: download links carry signed tokens in their query string. */
function withoutQuery(url: string): string {
  try {
    const parsed = new URL(url, location.href);
    return parsed.origin + parsed.pathname;
  } catch {
    return url.split('?')[0] ?? url;
  }
}

function isDownloadRequest(url: string): boolean {
  if (!armed) return false;
  send({ type: 'request-seen', url: withoutQuery(url) });
  return url.includes(DOWNLOAD_MARKER);
}

/** The page is about to fetch or open a file itself; hand the link over instead. */
function takeOverLink(url: string): boolean {
  if (!armed || !/^(https?|blob):/i.test(url)) return false;
  armed = false;
  blockDownloadsUntil = Date.now() + BLOCK_AFTER_CAPTURE_MS;
  send({ type: 'link', url });
  return true;
}

function captured(requestRun: number, url: string, status: number, body: ArrayBuffer) {
  if (requestRun !== run) return;
  armed = false;
  blockDownloadsUntil = Date.now() + BLOCK_AFTER_CAPTURE_MS;
  if (status < 200 || status >= 300) send({ type: 'capture-failed', status });
  else send({ type: 'captured', url, body }, [body]);
}

function captureFailed(requestRun: number, error: unknown) {
  if (requestRun === run) send({ type: 'capture-failed', reason: String(error) });
}

const nativeFetch = window.fetch;
window.fetch = function (this: unknown, input: RequestInfo | URL, init?: RequestInit) {
  const promise = nativeFetch.call(this, input, init);
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (isDownloadRequest(url)) {
    const requestRun = run;
    promise
      // Clone so the page still gets to read its own response.
      .then(async (response) => captured(requestRun, url, response.status, await response.clone().arrayBuffer()))
      .catch((error) => captureFailed(requestRun, error));
  }
  return promise;
} as typeof window.fetch;

const requestUrls = new WeakMap<XMLHttpRequest, string>();
const nativeXhrOpen = XMLHttpRequest.prototype.open;
const nativeSend = XMLHttpRequest.prototype.send;

XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
  requestUrls.set(this, String(url));
  return (nativeXhrOpen as (...args: unknown[]) => void).call(this, method, url, ...rest);
} as typeof XMLHttpRequest.prototype.open;

XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, body?: Document | XMLHttpRequestBodyInit | null) {
  const url = requestUrls.get(this) ?? '';
  if (isDownloadRequest(url)) {
    const requestRun = run;
    this.addEventListener('loadend', async () => {
      try {
        captured(requestRun, url, this.status, await responseBytes(this));
      } catch (error) {
        captureFailed(requestRun, error);
      }
    });
  }
  return nativeSend.call(this, body);
};

async function responseBytes(xhr: XMLHttpRequest): Promise<ArrayBuffer> {
  const encode = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;
  switch (xhr.responseType) {
    case 'arraybuffer':
      return (xhr.response as ArrayBuffer).slice(0);
    case 'blob':
      return (xhr.response as Blob).arrayBuffer();
    case 'json':
      return encode(JSON.stringify(xhr.response));
    case '':
    case 'text':
      return encode(xhr.responseText);
    default:
      throw new Error(`Unsupported response type "${xhr.responseType}"`);
  }
}

// While a conversion is running, the original file must not also land in Downloads.
const isBlocking = () => armed || Date.now() < blockDownloadsUntil;
const isFileDownload = (link: HTMLAnchorElement) => link.hasAttribute('download') || /\.3mf(\?|$)/i.test(link.href);

document.addEventListener(
  'click',
  (event) => {
    const link = (event.target as Element | null)?.closest?.('a');
    if (link && isBlocking() && isFileDownload(link)) {
      takeOverLink(link.href);
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true,
);

const nativeClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
  if (isBlocking() && isFileDownload(this)) {
    takeOverLink(this.href);
    return;
  }
  nativeClick.call(this);
};

const nativeOpen = window.open;
window.open = function (this: Window, url?: string | URL, ...rest: unknown[]) {
  const target = url === undefined ? '' : String(url);
  if (isBlocking() && /\.3mf(\?|$)/i.test(target)) {
    takeOverLink(new URL(target, location.href).href);
    return null;
  }
  return (nativeOpen as (...args: unknown[]) => Window | null).call(this, url, ...rest);
} as typeof window.open;

window.addEventListener('message', (event: MessageEvent<Partial<ToPage> & { channel?: string }>) => {
  if (event.source !== window || event.data?.channel !== CHANNEL) return;
  if (event.data.type === 'arm') {
    armed = true;
    run++;
  }
  if (event.data.type === 'disarm') {
    armed = false;
    run++;
  }
});
