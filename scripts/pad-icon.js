/**
 * One-off: make assets/images/icon.png a 1024x1024 square.
 *
 * - Preserves the original as assets/images/icon-original.png
 * - Scales artwork to 1024px wide (aspect ratio kept), centers it vertically
 * - Padding uses the artwork's own corner background color so it blends in
 *
 * Run: node scripts/pad-icon.js
 */
const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

const root = path.resolve(__dirname, "..");
const iconPath = path.join(root, "assets", "images", "icon.png");
const backupPath = path.join(root, "assets", "images", "icon-original.png");
const SIZE = 1024;

if (!fs.existsSync(backupPath)) {
  fs.copyFileSync(iconPath, backupPath);
  console.log("Original preserved -> assets/images/icon-original.png");
}

const src = PNG.sync.read(fs.readFileSync(iconPath));
console.log(`Source: ${src.width}x${src.height}`);

// Background color = the most common corner pixel
const corners = [
  [0, 0],
  [src.width - 1, 0],
  [0, src.height - 1],
  [src.width - 1, src.height - 1],
].map(([x, y]) => {
  const i = (src.width * y + x) << 2;
  return [src.data[i], src.data[i + 1], src.data[i + 2], src.data[i + 3]];
});
const counts = new Map(corners.map((c) => [c.join(","), 0]));
for (const c of corners) counts.set(c.join(","), counts.get(c.join(",")) + 1);
const [bgR, bgG, bgB, bgA] = corners
  .map((c) => c.join(","))
  .sort((a, b) => counts.get(b) - counts.get(a))[0]
  .split(",")
  .map(Number);
console.log(`Padding color: rgba(${bgR},${bgG},${bgB},${bgA})`);

// Bilinear downscale of the source to fit SIZE wide
const scale = Math.min(1, SIZE / src.width, SIZE / src.height);
const dstW = Math.round(src.width * scale);
const dstH = Math.round(src.height * scale);
const scaled = new PNG({ width: dstW, height: dstH });
for (let y = 0; y < dstH; y++) {
  for (let x = 0; x < dstW; x++) {
    const gx = Math.min(src.width - 1, x / scale);
    const gy = Math.min(src.height - 1, y / scale);
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = Math.min(src.width - 1, x0 + 1);
    const y1 = Math.min(src.height - 1, y0 + 1);
    const fx = gx - x0;
    const fy = gy - y0;
    const idx = (src.width * y0 + x0) << 2;
    const idxX = (src.width * y0 + x1) << 2;
    const idxY = (src.width * y1 + x0) << 2;
    const idxXY = (src.width * y1 + x1) << 2;
    const out = (dstW * y + x) << 2;
    for (let ch = 0; ch < 4; ch++) {
      const top = src.data[idx + ch] * (1 - fx) + src.data[idxX + ch] * fx;
      const bottom = src.data[idxY + ch] * (1 - fx) + src.data[idxXY + ch] * fx;
      scaled.data[out + ch] = Math.round(top * (1 - fy) + bottom * fy);
    }
  }
}

// Compose onto a SIZE x SIZE canvas of the padding color
const out = new PNG({ width: SIZE, height: SIZE });
for (let i = 0; i < SIZE * SIZE; i++) {
  out.data[i * 4] = bgR;
  out.data[i * 4 + 1] = bgG;
  out.data[i * 4 + 2] = bgB;
  out.data[i * 4 + 3] = bgA;
}
const offX = Math.round((SIZE - dstW) / 2);
const offY = Math.round((SIZE - dstH) / 2);
PNG.bitblt(scaled, out, 0, 0, dstW, dstH, offX, offY);

fs.writeFileSync(iconPath, PNG.sync.write(out));
console.log(`Written: assets/images/icon.png (${SIZE}x${SIZE}, art ${dstW}x${dstH} at ${offX},${offY})`);
