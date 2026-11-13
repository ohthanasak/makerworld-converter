import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import { findDownloadBar, findNativeDownload } from '../src/extension/download-bar';

// jsdom has no layout, so each element gets the size MakerWorld's page gave it.
function place(el: Element, width: number, height: number) {
  el.getBoundingClientRect = () => ({ width, height }) as DOMRect;
  el.getClientRects = () => (width > 0 ? [{}] : []) as unknown as DOMRectList;
}

function page(html: string) {
  const { document } = new JSDOM(`<body>${html}<div id="host"></div></body>`).window;
  // Taller than a button bar, so climbing stops below it.
  place(document.body, 1200, 5000);
  document.querySelectorAll('[data-size]').forEach((el) => {
    const [width, height] = el.getAttribute('data-size')!.split('x').map(Number);
    place(el, width!, height!);
  });
  return { document, host: document.querySelector('#host')! };
}

const POINTER = 'style="cursor:pointer"';
const realBar = (label: string) => `
  <div id="section" data-size="546x400">
    <div id="bar" data-size="546x72">
      <div id="row" data-size="490x48" ${POINTER}>
        <span id="real" class="primaryButton" data-size="442x48" ${POINTER}>${label}</span>
      </div>
    </div>
  </div>`;
const comment = (text: string) => `
  <div id="thread" data-size="690x378">
    <div id="reply" data-size="650x70"><div id="comment" data-size="650x20">${text}</div></div>
  </div>`;

describe('findDownloadBar', () => {
  it('is not drawn away by a wider comment that mentions Bambu Studio', () => {
    // Model 3078515: this comment made the button move far down the page.
    const { document, host } = page(realBar('Open in Bambu Studio') + comment('I enabled fuzzy skin in Bambu Studio'));
    expect(findDownloadBar(document, host)?.id).toBe('bar');
  });

  it('is not drawn away by a wider comment that mentions 3MF', () => {
    const { document, host } = page(comment('Could you share the 3mf please') + realBar('Download 3MF'));
    expect(findDownloadBar(document, host)?.id).toBe('bar');
  });

  it('prefers the primary button over a wider clickable link', () => {
    const link = `<a id="link" href="/x" data-size="700x20" ${POINTER}>Open in Bambu Studio</a>`;
    const { document, host } = page(link + realBar('Download 3MF'));
    expect(findDownloadBar(document, host)?.id).toBe('bar');
  });

  it('skips a hidden copy of the primary button', () => {
    const hidden = `<span id="hidden" class="primaryButton" data-size="0x0" ${POINTER}>Download 3MF</span>`;
    const { document, host } = page(hidden + realBar('Download 3MF'));
    expect(findDownloadBar(document, host)?.id).toBe('bar');
  });

  it('still finds a clickable control if MakerWorld renames the primary button class', () => {
    const renamed = realBar('Download 3MF').replace('class="primaryButton"', 'class="renamed"');
    const { document, host } = page(renamed + comment('I enabled fuzzy skin in Bambu Studio'));
    expect(findDownloadBar(document, host)?.id).toBe('bar');
  });

  it('finds nothing on a page with only text, so the button floats instead', () => {
    const { document, host } = page(comment('I enabled fuzzy skin in Bambu Studio'));
    expect(findDownloadBar(document, host)).toBeNull();
  });

  it('ignores anything inside our own button', () => {
    const { document, host } = page('');
    host.innerHTML = `<button id="own" ${POINTER}>Convert 3MF</button>`;
    place(host.querySelector('#own')!, 300, 48);
    expect(findDownloadBar(document, host)).toBeNull();
  });
});

describe('findNativeDownload', () => {
  it('does not take a comment that comes first on the page', () => {
    const { document, host } = page(comment('Could you share the 3mf please') + realBar('Download 3MF'));
    expect(findNativeDownload(document, host)?.id).toBe('real');
  });

  it('prefers the primary button over a link in the description', () => {
    const link = `<a id="link" href="/x" data-size="200x20" ${POINTER}>the 3mf file</a>`;
    const { document, host } = page(link + realBar('Download 3MF'));
    expect(findNativeDownload(document, host)?.id).toBe('real');
  });

  it('presses the label inside the primary button, so every click handler on the way up runs', () => {
    // On model 3078515 both .primaryButton and the div inside it have a click handler.
    const label = '<div id="guard"><span id="label">Download 3MF</span></div><svg id="icon"></svg>';
    const { document, host } = page(realBar(label));
    expect(findNativeDownload(document, host)?.id).toBe('label');
  });

  it('does not press "Open in Bambu Studio", which would start the slicer', () => {
    const { document, host } = page(realBar('Open in Bambu Studio'));
    expect(findNativeDownload(document, host)).toBeNull();
  });

  it('does not follow the card of another model named after 3MF', () => {
    // Model 3078515 recommends "mario bros 3mf MegaLab3D"; pressing it would leave the page.
    const card = `<a id="card" href="/en/models/2645648" data-size="192x19" ${POINTER}>mario bros 3mf MegaLab3D</a>`;
    const { document, host } = page(realBar('Open in Bambu Studio') + card);
    expect(findNativeDownload(document, host)).toBeNull();
  });

  it('takes the plain menu entry MakerWorld shows under the arrow, past that card', () => {
    const card = `<a id="card" href="/en/models/2645648" data-size="192x19" ${POINTER}>mario bros 3mf MegaLab3D</a>`;
    const entry = `<div id="entry" data-size="481x40" ${POINTER}>Download 3MF</div>`;
    const { document, host } = page(realBar('Open in Bambu Studio') + card + entry);
    expect(findNativeDownload(document, host)?.id).toBe('entry');
  });

  it('takes the menu entry when the primary button opens the slicer', () => {
    const menu = `<li id="entry" role="menuitem" data-size="200x40" ${POINTER}><span id="inner" data-size="150x20" ${POINTER}>Download 3MF</span></li>`;
    const { document, host } = page(realBar('Open in Bambu Studio') + menu);
    expect(findNativeDownload(document, host)?.id).toBe('inner');
  });
});
