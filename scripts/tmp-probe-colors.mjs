import sharp from 'sharp';

const buf = await sharp('public/assets/cib-logo.png').raw().toBuffer({ resolveWithObject: true });
const { data, info } = buf;
const W = info.width, H = info.height, CH = info.channels;

function patch(x, y, w, h) {
  const counts = new Map();
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const i = (yy * W + xx) * CH;
      if (data[i + 3] < 200) continue;
      const key = `${data[i]},${data[i + 1]},${data[i + 2]}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  return top.map(([k, n]) => `${k} x${n}`).join('  |  ');
}

console.log('wordmark C  (100,370,70,60):', patch(100, 370, 70, 60));
console.log('wordmark O  (150,300,60,60):', patch(150, 300, 60, 60));
console.log('wordmark D  (1090,360,70,70):', patch(1090, 360, 70, 70));
console.log('heart dark  (300,780,60,60):', patch(300, 780, 60, 60));
console.log('heart dark2 (200,900,60,60):', patch(200, 900, 60, 60));
console.log('heart pink  (180,620,60,60):', patch(180, 620, 60, 60));
console.log('heart pink2 (1000,700,60,60):', patch(1000, 700, 60, 60));
console.log('gold        (700,700,60,60):', patch(700, 700, 60, 60));
console.log('dove gold   (700,330,40,40):', patch(700, 330, 40, 40));
