import type { DownloadReply, ToBackground } from './messages';

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

// A new user has to pick their printer once; show them where. Updates stay quiet.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') void chrome.tabs.create({ url: chrome.runtime.getURL('options.html?welcome=1') });
});

chrome.runtime.onMessage.addListener((message: ToBackground, _sender, sendResponse: (reply: DownloadReply) => void) => {
  if (message?.type === 'open-options') {
    void chrome.runtime.openOptionsPage();
    return false;
  }
  if (message?.type !== 'download') return false;
  chrome.downloads
    .download({ url: message.url, filename: message.filename, conflictAction: 'uniquify' })
    .then(() => sendResponse({ ok: true }))
    .catch((error) => sendResponse({ ok: false, error: String(error) }));
  // Keep the channel open for the asynchronous reply.
  return true;
});
