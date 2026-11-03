// Messages between the page-world hook (injected.ts) and the content script.
export const CHANNEL = 'makerworld-converter';

export type ToPage = { type: 'arm' } | { type: 'disarm' };

export type FromPage =
  | { type: 'captured'; url: string; body: ArrayBuffer }
  /** The page went straight to a file link instead of asking its API first. */
  | { type: 'link'; url: string }
  /** A request the page made while we were waiting; only used to explain a failure. */
  | { type: 'request-seen'; url: string }
  /** `status` when MakerWorld refused; `reason` holds a technical error otherwise. */
  | { type: 'capture-failed'; status?: number; reason?: string };

// Messages from the content script or options page to the background worker.
export type ToBackground = { type: 'download'; url: string; filename: string } | { type: 'open-options' };
export type DownloadReply = { ok: true } | { ok: false; error: string };
