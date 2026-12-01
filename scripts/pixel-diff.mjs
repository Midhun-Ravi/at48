/**
 * Re-captures lossless screenshots in memory using the shared capture routine from
 * `scripts/capture-shots.mjs` and diffs them pixel-by-pixel against `../at48-shots-originals/before/*.png`,
 * masking interactive `.leaflet-container` map tiles.
 *
 * Usage:
 *   node scripts/pixel-diff.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { runCaptureSession } from './capture-shots.mjs';

const ORIGINALS_DIR = path.resolve(process.cwd(), '../at48-shots-originals/before');
const CHANNEL_TOLERANCE = 3;

function isMasked(x, y, masks) {
  for (const m of masks) {
    if (x >= m.x1 && x <= m.x2 && y >= m.y1 && y <= m.y2) return true;
  }
  return false;
}

async function diffFrame({ name, deviceScaleFactor, pngBuffer, masks }) {
  const baselinePath = path.join(ORIGINALS_DIR, `${name}.png`);
  if (!fs.existsSync(baselinePath)) {
    return { name, error: `Missing baseline: ${baselinePath}` };
  }

  const [cur, base] = await Promise.all([
    sharp(pngBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
    sharp(baselinePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
  ]);

  if (cur.info.width !== base.info.width || cur.info.height !== base.info.height) {
    return {
      name,
      dimensionMismatch: true,
      before: `${base.info.width}x${base.info.height}`,
      after: `${cur.info.width}x${cur.info.height}`,
    };
  }

  const { width, height } = cur.info;
  const totalPixels = width * height;
  let diffPixels = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isMasked(x, y, masks)) continue;
      const idx = (y * width + x) * 4;
      const dr = Math.abs(cur.data[idx] - base.data[idx]);
      const dg = Math.abs(cur.data[idx + 1] - base.data[idx + 1]);
      const db = Math.abs(cur.data[idx + 2] - base.data[idx + 2]);
      if (dr > CHANNEL_TOLERANCE || dg > CHANNEL_TOLERANCE || db > CHANNEL_TOLERANCE) {
        diffPixels++;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  const bboxCss =
    diffPixels > 0
      ? {
          x: Math.round(minX / deviceScaleFactor),
          y: Math.round(minY / deviceScaleFactor),
          w: Math.round((maxX - minX + 1) / deviceScaleFactor),
          h: Math.round((maxY - minY + 1) / deviceScaleFactor),
        }
      : null;

  return {
    name,
    diffPixels,
    totalPixels,
    pct: ((diffPixels / totalPixels) * 100).toFixed(4),
    bboxCss,
    maskedCount: masks.length,
  };
}

async function main() {
  const results = [];
  await runCaptureSession({
    onCapture: async frame => {
      results.push(await diffFrame(frame));
    },
  });

  console.log('\nLossless Pixel Diff Report (vs ../at48-shots-originals/before/*.png):');
  console.log('View                             | Changed px |   Diff % | Masked | BBox (CSS px)');
  console.log('---------------------------------|------------|----------|--------|------------------------');
  for (const r of results) {
    if (r.error || r.dimensionMismatch) {
      console.log(`${r.name.padEnd(32)} | ERROR: ${r.error || `dim ${r.before} vs ${r.after}`}`);
    } else {
      const bboxStr = r.bboxCss
        ? `x:${r.bboxCss.x} y:${r.bboxCss.y} w:${r.bboxCss.w} h:${r.bboxCss.h}`
        : 'none';
      console.log(
        `${r.name.padEnd(32)} | ${String(r.diffPixels).padStart(10)} | ${String(r.pct + '%').padStart(8)} | ${String(r.maskedCount).padStart(6)} | ${bboxStr}`
      );
    }
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
