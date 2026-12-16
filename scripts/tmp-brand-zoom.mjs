import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const logo = path.join(root, 'public', 'assets', 'cib-logo.png');
const out = path.join(root, 'scripts', 'tmp-brand-preview');

const zones = [
  { name: 'z1-left', left: 90, top: 250, width: 280, height: 300 },
  { name: 'z2-center', left: 540, top: 200, width: 340, height: 320 },
  { name: 'z3-right', left: 980, top: 250, width: 260, height: 300 },
];

for (const z of zones) {
  await sharp(logo).extract({ left: z.left, top: z.top, width: z.width, height: z.height })
    .flatten({ background: '#ffffff' })
    .resize({ width: 620, height: 620, fit: 'contain', background: '#ffffff' })
    .png().toFile(path.join(out, z.name + '.png'));
  console.log('wrote', z.name, `orig ${z.left},${z.top} ${z.width}x${z.height}`);
}
