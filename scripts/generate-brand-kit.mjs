// Generates the Couple in Bond brand kit:
//   public/assets/brand/logo-primary.png      full lockup (transparent)
//   public/assets/brand/logo-mark.png         heart + dove mark (transparent)
//   public/assets/brand/logo-mark-plum.png    mark on a plum tile for dark surfaces
//   public/assets/brand/favicon-{16,32,48}.png
//   public/assets/brand/apple-touch-icon-180.png
//   public/assets/brand/icon-{192,512}.png
//   public/assets/brand/social-share.png      1200x630 brand banner
//   public/assets/brand/color-palette.png     palette swatch sheet
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const assetsDir = path.join(rootDir, 'public', 'assets');
const outDir = path.join(assetsDir, 'brand');
const logoPath = path.join(assetsDir, 'cib-logo.png');

const SANS = "'Segoe UI', 'Helvetica Neue', Arial, 'Liberation Sans', sans-serif";
const SERIF = "'Georgia', 'Times New Roman', 'Noto Serif', serif";

const BRAND = {
  primary: '#ff4d6d',
  secondary: '#6a00f4',
  accent: '#ff77a9',
  pink: '#fff1f5',
  lilac: '#f6efff',
  ink: '#291b2d',
  muted: '#6f6573',
  gold: '#f5b921',
};

const PALETTE = [
  { name: 'Coral', hex: '#ff4d6d', role: 'Primary · actions, CTA, highlights', text: '#ffffff' },
  { name: 'Plum', hex: '#6a00f4', role: 'Secondary · accents, kickers, links', text: '#ffffff' },
  { name: 'Blush', hex: '#ff77a9', role: 'Accent · gradients, badges', text: '#291b2d' },
  { name: 'Gold', hex: '#f5b921', role: 'Logo accent · warm highlights', text: '#291b2d' },
  { name: 'Shell', hex: '#fff1f5', role: 'Tint · card backgrounds', text: '#291b2d' },
  { name: 'Lilac', hex: '#f6efff', role: 'Tint · chips, soft panels', text: '#291b2d' },
  { name: 'Ink', hex: '#291b2d', role: 'Text · headings and body copy', text: '#ffffff' },
  { name: 'Muted', hex: '#6f6573', role: 'Text · secondary copy', text: '#ffffff' },
];

// The logo is a 1254x1254 transparent PNG: an arced wordmark sits above a pink
// heart swirl, a gold dove, and a gold heart stroke. The wordmark letters touch
// neither the heart nor the dove, so the mark is recovered by dropping every
// small connected component and keeping the artwork.
const HEART = { left: 118, top: 452, width: 1074, height: 748 };
const CANVAS = { width: 1074, height: 960 };
const MIN_COMPONENT_AREA = 12000;

function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function stripWordmark() {
  const { data, info } = await sharp(logoPath).raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels: CH } = info;
  const total = W * H;
  const alpha = new Uint8Array(total);
  for (let i = 0; i < total; i++) alpha[i] = data[i * CH + 3] > 40 ? 1 : 0;

  const labels = new Int32Array(total).fill(-1);
  const stack = new Int32Array(total);
  const components = [];
  for (let start = 0; start < total; start++) {
    if (!alpha[start] || labels[start] !== -1) continue;
    const id = components.length;
    let sp = 0;
    stack[sp++] = start;
    labels[start] = id;
    let area = 0;
    let minX = W;
    let minY = H;
    let maxX = 0;
    let maxY = 0;
    while (sp > 0) {
      const p = stack[--sp];
      area++;
      const x = p % W;
      const y = (p / W) | 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const push = (n) => {
        if (alpha[n] && labels[n] === -1) {
          labels[n] = id;
          stack[sp++] = n;
        }
      };
      if (x > 0) push(p - 1);
      if (x < W - 1) push(p + 1);
      if (y > 0) push(p - W);
      if (y < H - 1) push(p + W);
    }
    components.push({ id, area, minX, minY, maxX, maxY });
  }

  const keep = new Set(
    components.filter((c) => c.area >= MIN_COMPONENT_AREA).map((c) => c.id)
  );
  const out = Buffer.from(data);
  for (let i = 0; i < total; i++) {
    if (alpha[i] && !keep.has(labels[i])) out[i * CH + 3] = 0;
  }

  console.log(
    'components:',
    components
      .slice()
      .sort((a, b) => b.area - a.area)
      .map((c) => `${c.area}@${c.minX},${c.minY}`)
      .join(' ')
  );

  return sharp(out, { raw: { width: W, height: H, channels: CH } }).png().toBuffer();
}

async function buildMark() {
  const stripped = await stripWordmark();
  // Crop to the artwork and square it up for icon use.
  const meta = await sharp(stripped).metadata();
  const mark = await sharp(stripped)
    .trim({ threshold: 2 })
    .resize({ width: 1024, height: 1024, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  console.log('source logo:', meta.width + 'x' + meta.height);
  return mark;
}

async function roundedTile(size, backgroundSvg, markBuffer, padding) {
  const inner = Math.round(size * (1 - padding * 2));
  const mark = await sharp(markBuffer).resize({ width: inner, height: inner, fit: 'contain' }).png().toBuffer();
  const background = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${backgroundSvg}</svg>`
  );
  return sharp({ create: { width: size, height: size, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } })
    .composite([
      { input: background, left: 0, top: 0, blend: 'over' },
      { input: mark, left: Math.round((size - inner) / 2), top: Math.round((size - inner) / 2), blend: 'over' },
    ])
    .png()
    .toBuffer();
}

function paletteSheet() {
  const W = 1200;
  const H = 760;
  const cols = 4;
  const cardW = 264;
  const cardH = 132;
  const gap = 20;
  const startX = 40;
  const startY = 150;
  const swatches = PALETTE.map((c, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cardW + gap);
    const y = startY + row * (cardH + gap);
    return `
      <g>
        <rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="20" fill="${c.hex}" stroke="rgba(73,34,86,0.12)"/>
        <text x="${x + 18}" y="${y + 44}" font-family="${SANS}" font-size="22" font-weight="800" fill="${c.text}">${escapeXml(c.name)}</text>
        <text x="${x + 18}" y="${y + 72}" font-family="${SANS}" font-size="17" font-weight="700" fill="${c.text}" opacity="0.85">${escapeXml(c.hex.toUpperCase())}</text>
        <text x="${x + 18}" y="${y + 100}" font-family="${SANS}" font-size="13" font-weight="600" fill="${c.text}" opacity="0.72">${escapeXml(c.role)}</text>
      </g>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fff1f5"/><stop offset="52%" stop-color="#f6efff"/><stop offset="100%" stop-color="#ffe3eb"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <text x="${startX}" y="72" font-family="${SANS}" font-size="40" font-weight="800" fill="#291b2d">Couple in Bond · Colour palette</text>
    <text x="${startX}" y="106" font-family="${SANS}" font-size="19" font-weight="600" fill="#6f6573">Coral and plum lead, blush and gold support, shell and lilac carry the surfaces.</text>
    ${swatches}
  </svg>`;
}

function socialBanner(logoDataUri) {
  const W = 1200;
  const H = 630;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ff9a9e"/><stop offset="48%" stop-color="#fad0c4"/><stop offset="100%" stop-color="#fbc2eb"/>
      </linearGradient>
      <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#ff4d6d"/><stop offset="100%" stop-color="#6a00f4"/>
      </linearGradient>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="18" stdDeviation="26" flood-color="#491256" flood-opacity="0.22"/>
      </filter>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <g filter="url(#shadow)">
      <rect x="72" y="86" width="1056" height="458" rx="40" fill="rgba(255,255,255,0.92)" stroke="rgba(255,255,255,0.9)"/>
    </g>
    <rect x="72" y="86" width="10" height="458" rx="5" fill="url(#accent)"/>
    <image href="${logoDataUri}" x="136" y="146" width="330" height="330"/>
    <text x="520" y="248" font-family="${SANS}" font-size="26" font-weight="800" letter-spacing="3" fill="#6a00f4">COUPLE IN BOND</text>
    <text x="520" y="308" font-family="${SERIF}" font-size="46" font-weight="700" fill="#291b2d">Playful tools for</text>
    <text x="520" y="360" font-family="${SERIF}" font-size="46" font-weight="700" fill="#291b2d">closer couples</text>
    <text x="520" y="408" font-family="${SANS}" font-size="20" font-weight="600" fill="#6f6573">Quizzes · Polls · Quotes · Calculators</text>
    <rect x="520" y="446" width="230" height="52" rx="26" fill="url(#accent)"/>
    <text x="635" y="479" text-anchor="middle" font-family="${SANS}" font-size="19" font-weight="800" fill="#ffffff">couplein.bond</text>
  </svg>`;
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const mark = await buildMark();

  const write = async (name, buffer) => {
    await sharp(buffer).png().toFile(path.join(outDir, name));
    console.log('wrote', name);
  };

  await write('logo-primary.png', await sharp(logoPath).png().toBuffer());
  await write('logo-mark.png', mark);

  const WHITE_TILE = (size, radius) =>
    `<rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#ffffff"/>`;
  const GRADIENT_TILE = (size, radius) =>
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
       <stop offset="0%" stop-color="#ff9a9e"/><stop offset="48%" stop-color="#fad0c4"/><stop offset="100%" stop-color="#fbc2eb"/>
     </linearGradient></defs>
     <rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="url(#g)"/>`;
  const PLUM_TILE = (size, radius) =>
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
       <stop offset="0%" stop-color="#6a00f4"/><stop offset="100%" stop-color="#4a00a8"/>
     </linearGradient></defs>
     <rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="url(#g)"/>`;

  // Favicons: the mark on a white tile.
  for (const size of [16, 32, 48]) {
    const tile = await roundedTile(size * 4, WHITE_TILE(size * 4, Math.round(size * 0.22)), mark, 0.08);
    await sharp(tile).resize(size, size).png().toFile(path.join(outDir, `favicon-${size}.png`));
    console.log('wrote', `favicon-${size}.png`);
  }

  const apple = await roundedTile(360, WHITE_TILE(360, 80), mark, 0.1);
  await sharp(apple).resize(180, 180).png().toFile(path.join(outDir, 'apple-touch-icon-180.png'));
  console.log('wrote apple-touch-icon-180.png');

  // PWA icons on the brand gradient.
  for (const size of [192, 512]) {
    const tile = await roundedTile(size, GRADIENT_TILE(size, Math.round(size * 0.22)), mark, 0.11);
    await sharp(tile).png().toFile(path.join(outDir, `icon-${size}.png`));
    console.log('wrote', `icon-${size}.png`);
  }

  // Mark on a plum tile for dark surfaces.
  await write('logo-mark-plum.png', await roundedTile(512, PLUM_TILE(512, 112), mark, 0.13));

  const logoDataUri = `data:image/png;base64,${(await sharp(logoPath).resize(660, 660, { fit: 'contain' }).png().toBuffer()).toString('base64')}`;
  await sharp(Buffer.from(socialBanner(logoDataUri))).png().toFile(path.join(outDir, 'social-share.png'));
  console.log('wrote social-share.png');

  await sharp(Buffer.from(paletteSheet())).png().toFile(path.join(outDir, 'color-palette.png'));
  console.log('wrote color-palette.png');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
