import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const logo = path.join(root, 'public', 'assets', 'cib-logo.png');
const out = path.join(root, 'scripts', 'tmp-brand-preview');

const meta = await sharp(logo).metadata();
console.log('logo size:', meta.width, 'x', meta.height);

const candidates = [
  { name: 'a-heart-only', left: 120, top: 460, width: 1071, height: 731 },
  { name: 'b-dove-heart', left: 120, top: 240, width: 1071, height: 951 },
  { name: 'c-circle', left: 335, top: 245, width: 730, height: 730 },
  { name: 'd-center-swirl', left: 313, top: 460, width: 690, height: 731 },
];

for (const c of candidates) {
  const buf = await sharp(logo).extract({ left: c.left, top: c.top, width: c.width, height: c.height }).png().toBuffer();
  await sharp(buf).flatten({ background: '#ffffff' }).resize({ width: 600, height: 600, fit: 'contain', background: '#ffffff' }).png().toFile(path.join(out, c.name + '.png'));
  console.log('wrote', c.name, c.width + 'x' + c.height);
}
