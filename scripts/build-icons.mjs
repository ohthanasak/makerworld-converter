// Turns the artwork in design/ into the images the extension ships.
//
//   design/icon-source.png -> src/extension/assets/icon{16,32,48,128}.png
//                             (the rounded square, cut out with transparent corners)
//   design/logo-source.png -> src/extension/assets/logo.png (its artwork with the name and
//                             printers set as text, margins trimmed)
//
// Usage: node scripts/build-icons.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src/extension/assets');
mkdirSync(out, { recursive: true });

/** Bounding box of the pixels `isInside` accepts. */
function boundingBox({ data, info }, isInside) {
  let [x0, y0, x1, y1] = [info.width, info.height, -1, -1];
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      if (!isInside(data[i], data[i + 1], data[i + 2])) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

// --- icon ---
const iconSource = join(root, 'design/icon-source.png');
const icon = await sharp(iconSource).removeAlpha().raw().toBuffer({ resolveWithObject: true });
// The square is saturated blue and teal, so its red channel is low; the white page and
// the pale glow under it are not.
const isSquare = (r) => r < 150;
const square = boundingBox(icon, isSquare);
const side = Math.min(square.width, square.height);
const box = {
  left: square.left + Math.floor((square.width - side) / 2),
  top: square.top + Math.floor((square.height - side) / 2),
  width: side,
  height: side,
};

// Corner radius, measured: `depth` rows down, the square's edge starts `inset` pixels in.
// A circular corner of radius R starts at R - sqrt(2*R*depth - depth^2); find the R that fits.
const depth = Math.round(side * 0.02);
let inset = 0;
const redAt = (x, y) => icon.data[(y * icon.info.width + x) * icon.info.channels];
while (inset < side / 2 && !isSquare(redAt(box.left + inset, box.top + depth))) inset++;
let radius = depth;
for (let r = depth; r <= side / 2; r++) {
  const expected = r - Math.sqrt(2 * r * depth - depth * depth);
  if (expected >= inset) {
    radius = r;
    break;
  }
}

const mask = Buffer.from(`<svg width="${side}" height="${side}"><rect width="${side}" height="${side}" rx="${radius}" ry="${radius}"/></svg>`);
const cutOut = await sharp(iconSource).extract(box).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
for (const size of [16, 32, 48, 128]) {
  await sharp(cutOut).resize(size, size).png().toFile(join(out, `icon${size}.png`));
}
console.log(`icon: square ${side}px at ${box.left},${box.top}, corner radius ${radius}px (${Math.round((radius / side) * 100)}%)`);

// --- logo ---
const logoSource = join(root, 'design/logo-source.png');
const source = await sharp(logoSource).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const [srcR, srcG, srcB] = source.data;

// The source image spells out an older name, so only its artwork, on the left, is kept.
const ARTWORK_WIDTH = 660;
const LOGO_NAME = ['MakerWorld', 'Converter'];
const LOGO_TAGLINE = 'PRINT PROFILES FOR CREALITY PRINT AND SNAPMAKER ORCA';
const LOGO_PRINTERS = 'SPARKX i7  |  SPARKX i8  |  K2  |  K3  |  K2 PLUS  |  K2 PRO  |  K2 SE  |  SNAPMAKER U1';
const logoFont = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
const lettering = Buffer.from(`<svg width="${source.info.width}" height="${source.info.height}" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="brand" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#0b63f6"/><stop offset="0.55" stop-color="#0a9bf5"/><stop offset="1" stop-color="#17cfc0"/></linearGradient></defs>
  <text x="${ARTWORK_WIDTH + 20}" y="350" font-family="${logoFont}" font-size="118" font-weight="800" letter-spacing="-3"><tspan fill="#0d1b2a">${LOGO_NAME[0]}</tspan><tspan dx="34" fill="url(#brand)">${LOGO_NAME[1]}</tspan></text>
  <text x="${ARTWORK_WIDTH + 24}" y="420" font-family="${logoFont}" font-size="31" font-weight="600" letter-spacing="3" fill="#6b7686">${LOGO_TAGLINE}</text>
  <text x="${ARTWORK_WIDTH + 24}" y="492" font-family="${logoFont}" font-size="27" font-weight="500" letter-spacing="1" fill="#8a94a3">${LOGO_PRINTERS}</text>
</svg>`);
const artwork = await sharp(logoSource).removeAlpha().extract({ left: 0, top: 0, width: ARTWORK_WIDTH, height: source.info.height }).png().toBuffer();
const composed = await sharp({ create: { width: source.info.width, height: source.info.height, channels: 3, background: { r: srcR, g: srcG, b: srcB } } })
  .composite([{ input: artwork, left: 0, top: 0 }, { input: lettering, left: 0, top: 0 }])
  .png()
  .toBuffer();

const logo = await sharp(composed).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const [bgR, bgG, bgB] = logo.data;
const differs = (r, g, b) => Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB) > 24;
const content = boundingBox(logo, differs);
const pad = 28;
const left = Math.max(content.left - pad, 0);
const top = Math.max(content.top - pad, 0);
const trimmed = {
  left,
  top,
  width: Math.min(content.left + content.width + pad, logo.info.width) - left,
  height: Math.min(content.top + content.height + pad, logo.info.height) - top,
};
await sharp(composed).extract(trimmed).resize({ width: 1400 }).png().toFile(join(out, 'logo.png'));
const hex = [bgR, bgG, bgB].map((v) => v.toString(16).padStart(2, '0')).join('');
console.log(`logo: trimmed to ${trimmed.width}x${trimmed.height}, background #${hex}`);
