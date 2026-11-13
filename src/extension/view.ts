// Markup shared by the MakerWorld panel and the file converter page. Everything that
// comes out of a 3MF (names, values) is escaped before it reaches innerHTML.
import type { Analysis, OverflowPolicy } from '../core/convert';
import type { Converted } from './flow';
import { errorText, t, tm, u1ActionText, u1WarningText } from './i18n';
import type { U1Report } from './u1';

export const escapeHtml = (text: unknown) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const swatch = (colour: string) =>
  `<span class="swatch" style="background:${/^#[0-9A-F]{6}$/i.test(colour) ? colour : '#fff'}"></span>`;

const shortPreset = (name: string) => name.replace(/\s*@.*$/, '');

/** The logo's blue-to-teal sweep, used for every primary action. */
export const BRAND_GRADIENT = 'linear-gradient(100deg, #0b63f6 0%, #0a9bf5 55%, #17cfc0 100%)';

// Colours are variables with light defaults: the panel on MakerWorld uses the defaults,
// while the options page redefines them for dark mode.
export const STYLE = `
  :host, .mwc { font: 13px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink, #1c2024); }
  .card { background: var(--surface, #fff); border: 1px solid var(--line, #d9dde3); border-radius: 12px; box-shadow: 0 8px 28px rgba(15, 23, 42, .18); padding: 14px 16px; }
  h3 { margin: 0 0 8px; font-size: 14px; }
  p { margin: 6px 0; }
  ul { margin: 6px 0; padding-left: 18px; }
  .muted { color: var(--muted, #667085); }
  .row { display: flex; align-items: center; gap: 8px; margin: 3px 0; }
  .swatch { flex: none; width: 14px; height: 14px; border-radius: 50%; border: 1px solid rgba(128, 128, 128, .55); }
  .note { background: var(--note-bg, #eef4ff); border: 1px solid var(--note-line, #c3d5f7); border-radius: 8px; padding: 6px 10px; margin: 8px 0; }
  .warn { background: var(--warn-bg, #fff6e0); border: 1px solid var(--warn-line, #f1d38a); border-radius: 8px; padding: 6px 10px; margin: 8px 0; }
  .error { background: var(--error-bg, #fdecec); border: 1px solid var(--error-line, #f0b4b4); border-radius: 8px; padding: 6px 10px; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  button { font: inherit; color: inherit; cursor: pointer; border-radius: 8px; border: 1px solid var(--line, #c5cad3); background: var(--surface, #fff); padding: 7px 12px; }
  button.primary { background: ${BRAND_GRADIENT}; border-color: transparent; color: #fff; font-weight: 600; }
  button:hover { filter: brightness(.96); }
  details { margin-top: 8px; }
  summary { cursor: pointer; color: var(--muted, #475467); }
  code { font: 12px ui-monospace, Consolas, monospace; }
`;

function u1ReportHtml(report: U1Report, fileName: string, printerName: string): string {
  const filaments = report.filaments
    .map((f) => `<div class="row">${swatch(f.colour)}<span>${escapeHtml(t('report.slot', { slot: f.slot, preset: shortPreset(f.preset) || f.type }))}</span></div>`)
    .join('');
  const warnings = [
    ...(report.tooManyOnPlate ? [t('report.u1TooManyFilaments', { count: report.tooManyOnPlate })] : []),
    ...(report.otherNozzle
      ? [
          report.unchanged
            ? t('report.u1NozzleKept', { project: report.nozzle, selected: report.otherNozzle })
            : t('report.u1NozzleChanged', { project: report.otherNozzle, selected: report.nozzle }),
        ]
      : []),
    ...(report.layerClamped ? [t('report.u1LayerClamped', { ...report.layerClamped, nozzle: report.nozzle })] : []),
    ...report.warnings.map(u1WarningText),
  ]
    .map((w) => `<div class="warn">${escapeHtml(w)}</div>`)
    .join('');
  const actions = report.actions.map((a) => `<li>${escapeHtml(u1ActionText(a))}</li>`).join('');
  const title = report.unchanged ? t('report.u1UnchangedTitle', { printer: printerName }) : t('report.title', { printer: printerName });
  return `
    <h3>${escapeHtml(title)}</h3>
    <p class="muted">${escapeHtml(fileName)}</p>
    ${report.unchanged ? `<div class="note">${escapeHtml(t('report.u1Unchanged'))}</div>` : ''}
    <p>${report.unchanged ? '' : `${escapeHtml(report.sourceProcess)} &rarr; `}<b>${escapeHtml(shortPreset(report.targetProcess))}</b>
      <span class="muted">(${escapeHtml(t('report.u1Nozzle', { nozzle: report.nozzle }))})</span></p>
    ${filaments}
    ${warnings}
    ${actions ? `<details><summary>${escapeHtml(t('report.u1Actions', { count: report.actions.length }))}</summary><ul>${actions}</ul></details>` : ''}
    <p class="muted">${escapeHtml(t('report.u1Check'))}</p>`;
}

export function reportHtml(converted: Converted): string {
  if (converted.engine === 'u1') return u1ReportHtml(converted.report, converted.fileName, converted.printerName);
  const { report, fileName, printerName } = converted;
  const filaments = report.filaments.target
    .map((f) => {
      const merged = f.sources.length > 1 ? ` <span class="muted">${escapeHtml(t('report.merged', { sources: f.sources.join(' + ') }))}</span>` : '';
      const label = t('report.slot', { slot: f.slot, preset: shortPreset(f.preset) });
      return `<div class="row">${swatch(f.colour)}<span>${escapeHtml(label)}${merged}</span></div>`;
    })
    .join('');
  const applied = report.applied
    .map((a) => `<li><code>${escapeHtml(a.key)}</code> = ${escapeHtml([a.value].flat()[0])}${a.note ? ` <span class="muted">(${escapeHtml(tm(a.note))})</span>` : ''}</li>`)
    .join('');
  const skipped = report.skipped.map((s) => `<li><code>${escapeHtml(s.key)}</code>: ${escapeHtml(tm(s.reason))}</li>`).join('');
  const notes = report.notes.map((n) => `<div class="note">${escapeHtml(tm(n))}</div>`).join('');
  const warnings = report.warnings.map((w) => `<div class="warn">${escapeHtml(tm(w))}</div>`).join('');
  const summary =
    t('report.kept', { count: report.applied.length }) + (report.skipped.length ? t('report.left', { count: report.skipped.length }) : '');

  return `
    <h3>${escapeHtml(t('report.title', { printer: printerName }))}</h3>
    <p class="muted">${escapeHtml(fileName)}</p>
    <p>${escapeHtml(report.source.process)} &rarr; <b>${escapeHtml(shortPreset(report.target.process))}</b>
      <span class="muted">(${escapeHtml(tm(report.target.processReason))})</span></p>
    ${filaments}
    ${notes}
    ${warnings}
    <details><summary>${escapeHtml(summary)}</summary>
      <ul>${applied}</ul>${skipped ? `<ul class="muted">${skipped}</ul>` : ''}
    </details>
    <p class="muted">${escapeHtml(t('report.check', { slicer: converted.slicerName }))}</p>`;
}

export function overflowHtml(analysis: Analysis): string {
  const bySlot = new Map(analysis.filaments.map((f) => [f.slot, f]));
  const used = analysis.filaments
    .filter((f) => f.used)
    .map((f) => `<div class="row">${swatch(f.colour)}<span>${f.slot}: ${escapeHtml(f.type)} <span class="muted">${escapeHtml(shortPreset(f.name))}</span></span></div>`)
    .join('');
  const merges = analysis.suggestedMerges
    .map((m) => `<div class="row">${swatch(bySlot.get(m.from)?.colour ?? '')}<span>${m.from} &rarr;</span>${swatch(bySlot.get(m.into)?.colour ?? '')}<span>${m.into}</span></div>`)
    .join('');
  const choice = (policy: OverflowPolicy, label: string, primary = false) =>
    `<button data-overflow="${policy}"${primary ? ' class="primary"' : ''}>${escapeHtml(label)}</button>`;
  const counts = { count: analysis.usedCount, slots: analysis.slots, max: analysis.maxPerPlate };

  return `
    <h3>${escapeHtml(t('overflow.title', counts))}</h3>
    <p>${escapeHtml(t(analysis.plateCount > 1 ? 'overflow.questionPlate' : 'overflow.question', counts))}</p>
    ${used}
    <p>${escapeHtml(t('overflow.mergePreview'))}</p>
    ${merges}
    <div class="actions">
      ${choice('merge', t('overflow.merge'), true)}
      ${choice('keep', t('overflow.keep', counts))}
      ${choice('stop', t('overflow.cancel'))}
    </div>`;
}

export function errorHtml(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  return `<h3>${escapeHtml(t('error.title'))}</h3><div class="error">${escapeHtml(errorText(error))}${code ? ` <span class="muted">(${escapeHtml(code)})</span>` : ''}</div>`;
}

/** Shows the overflow question in `container` and resolves with the button pressed. */
export function askOverflowIn(container: HTMLElement, analysis: Analysis): Promise<OverflowPolicy | null> {
  container.innerHTML = overflowHtml(analysis);
  return new Promise((resolve) => {
    container.querySelectorAll<HTMLButtonElement>('button[data-overflow]').forEach((button) => {
      button.addEventListener('click', () => resolve(button.dataset.overflow as OverflowPolicy), { once: true });
    });
  });
}
