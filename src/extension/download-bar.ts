// Finds MakerWorld's own download controls. Comments and descriptions can hold the same
// words ("I enabled fuzzy skin in Bambu Studio"), so wording alone does not identify one:
// a control must also be clickable, and the page's primary button comes before the rest.

const BAR_LABEL = /\b3mf\b|bambu studio/i;
const FILE_LABEL = /\b3mf\b/i;
const MAX_LABEL_LENGTH = 40;
// The tallest a one-line button bar gets; anything taller is a container around it.
const MAX_BUTTON_BAR_HEIGHT = 90;
const PRIMARY_BUTTON = '.primaryButton';

function controls(doc: Document, selector: string, label: RegExp, ignore: Node): HTMLElement[] {
  const view = doc.defaultView!;
  return [...doc.querySelectorAll<HTMLElement>(selector)].filter((el) => {
    // A link leads elsewhere, such as the card of another model named "... 3mf ...".
    if (ignore.contains(el) || el.children.length > 2 || el.closest('a[href]')) return false;
    const text = el.textContent?.trim() ?? '';
    return (
      text.length <= MAX_LABEL_LENGTH &&
      label.test(text) &&
      el.getClientRects().length > 0 &&
      view.getComputedStyle(el).cursor === 'pointer'
    );
  });
}

/** MakerWorld's main download bar ("Download 3MF" / "Open in Bambu Studio" plus its arrow). */
export function findDownloadBar(doc: Document, ignore: Node): HTMLElement | null {
  const primary = controls(doc, PRIMARY_BUTTON, BAR_LABEL, ignore);
  const labels = primary.length ? primary : controls(doc, 'button, a, [role="button"], span, div', BAR_LABEL, ignore);
  // Responsive layouts keep hidden copies; the widest visible label is the real button.
  const label = labels.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
  if (!label) return null;

  // Climb to the whole bar: the widest ancestor that is still one button row high.
  let bar = label;
  while (bar.parentElement && bar.parentElement.getBoundingClientRect().height <= MAX_BUTTON_BAR_HEIGHT) bar = bar.parentElement;
  return bar.getBoundingClientRect().height <= MAX_BUTTON_BAR_HEIGHT ? bar : null;
}

/** The "Download 3MF" control currently on screen, never one that opens the slicer. */
export function findNativeDownload(doc: Document, ignore: Node): HTMLElement | null {
  const primary = controls(doc, PRIMARY_BUTTON, FILE_LABEL, ignore)[0];
  if (primary) {
    // MakerWorld has click handlers on several layers, and a click only bubbles upward:
    // press the element holding the label so that every layer sees it.
    let label = primary;
    for (;;) {
      const next = [...label.children].find((child) => FILE_LABEL.test(child.textContent ?? ''));
      if (!next) return label;
      label = next as HTMLElement;
    }
  }
  const candidates = controls(doc, 'button, a, [role="button"], [role="menuitem"], li, span, div', FILE_LABEL, ignore);
  // The innermost match is the control itself rather than a wrapper around it.
  return candidates.find((el) => !candidates.some((other) => other !== el && el.contains(other))) ?? null;
}
