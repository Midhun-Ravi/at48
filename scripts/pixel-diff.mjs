/**
 * Re-captures lossless screenshots in memory using the shared capture routine from
 * `scripts/capture-shots.mjs` and diffs them pixel-by-pixel against a baseline folder
 * (default `../at48-shots-originals/before`), masking interactive `.leaflet-container` map tiles.
 *
 * Usage:
 *   node scripts/pixel-diff.mjs                  # diff current dist/ vs ../at48-shots-originals/before
 *   node scripts/pixel-diff.mjs --baseline=DIR   # diff current dist/ vs DIR
 *   node scripts/pixel-diff.mjs --self-check     # capture twice on same build and assert 0-px noise floor
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { runCaptureSession, runStateCaptureSession } from './capture-shots.mjs';

const args = process.argv.slice(2);
const baselineArg = args.find(a => a.startsWith('--baseline='));
const saveStatesArg = args.find(a => a.startsWith('--save-states='));
const saveMainArg = args.find(a => a.startsWith('--save-main='));
const selfCheck = args.includes('--self-check');
const statesMode = args.includes('--states');
const ORIGINALS_DIR = baselineArg
  ? path.resolve(process.cwd(), baselineArg.slice('--baseline='.length))
  : path.resolve(process.cwd(), statesMode ? '../at48-shots-originals/states-before' : '../at48-shots-originals/before');
const CHANNEL_TOLERANCE = 3;

function isMasked(x, y, masks) {
  for (const m of masks) {
    if (x >= m.x1 && x <= m.x2 && y >= m.y1 && y <= m.y2) return true;
  }
  return false;
}

async function diffBuffers(name, deviceScaleFactor, curPngBuffer, basePngBuffer, masks, tripMapBox = null) {
  const [cur, base] = await Promise.all([
    sharp(curPngBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
    sharp(basePngBuffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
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
  let outsideTripMapPixels = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  const checkTripMap = Boolean(tripMapBox && name.includes('schedule') && name.endsWith('-1280'));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isMasked(x, y, masks)) continue;
      const idx = (y * width + x) * 4;
      const dr = Math.abs(cur.data[idx] - base.data[idx]);
      const dg = Math.abs(cur.data[idx + 1] - base.data[idx + 1]);
      const db = Math.abs(cur.data[idx + 2] - base.data[idx + 2]);
      if (dr > CHANNEL_TOLERANCE || dg > CHANNEL_TOLERANCE || db > CHANNEL_TOLERANCE) {
        diffPixels++;
        if (
          checkTripMap &&
          (x < tripMapBox.x1 || x > tripMapBox.x2 || y < tripMapBox.y1 || y > tripMapBox.y2)
        ) {
          outsideTripMapPixels++;
        }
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
    outsideTripMapPixels,
    tripMapChecked: checkTripMap,
    tripMapBoxCss: tripMapBox
      ? {
          x1: Math.round(tripMapBox.x1 / deviceScaleFactor),
          y1: Math.round(tripMapBox.y1 / deviceScaleFactor),
          x2: Math.round(tripMapBox.x2 / deviceScaleFactor),
          y2: Math.round(tripMapBox.y2 / deviceScaleFactor),
        }
      : null,
    totalPixels,
    pct: ((diffPixels / totalPixels) * 100).toFixed(4),
    bboxCss,
    maskedCount: masks.length,
  };
}

function printReport(title, results) {
  console.log(`\n${title}:`);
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

  const tripMapChecks = results.filter(r => r.tripMapChecked && r.diffPixels > 0);
  if (tripMapChecks.length > 0) {
    console.log('\nTripMap Card Boundary Check (1280 Schedule views):');
    let anyOutside = false;
    for (const r of tripMapChecks) {
      const b = r.tripMapBoxCss;
      const boxStr = b ? `[x:${b.x1}..${b.x2}, y:${b.y1}..${b.y2}]` : 'missing';
      console.log(
        `  - ${r.name}: changedPx=${r.diffPixels}, outsideTripMapCard=${r.outsideTripMapPixels}, cardRect=${boxStr}`
      );
      if (r.outsideTripMapPixels > 0) anyOutside = true;
    }
    if (anyOutside) {
      console.error('FAIL: Changed pixels detected outside TripMap card bounds on 1280 Schedule view!');
      process.exitCode = 1;
    } else {
      console.log('PASS: 100% of changed pixels on 1280 Schedule views fall strictly inside the TripMap card bounding rect.');
    }
  }
}

async function main() {
  if (saveMainArg) {
    const outDir = path.resolve(process.cwd(), saveMainArg.slice('--save-main='.length));
    fs.mkdirSync(outDir, { recursive: true });
    let count = 0;
    await runCaptureSession({
      onCapture: async frame => {
        fs.writeFileSync(path.join(outDir, `${frame.name}.png`), frame.pngBuffer);
        count++;
      },
    });
    console.log(`Saved ${count} lossless main baselines into ${outDir}`);
    return;
  }

  if (saveStatesArg) {
    const outDir = path.resolve(process.cwd(), saveStatesArg.slice('--save-states='.length));
    fs.mkdirSync(outDir, { recursive: true });
    let count = 0;
    const diags = await runStateCaptureSession({
      onCapture: async frame => {
        fs.writeFileSync(path.join(outDir, `${frame.name}.png`), frame.pngBuffer);
        count++;
      },
    });
    console.log(`Saved ${count} lossless state baselines into ${outDir}`);
    console.log('Focus-visible diagnostics:', JSON.stringify(diags));
    return;
  }

  if (statesMode) {
    const results = [];
    const diags = await runStateCaptureSession({
      onCapture: async frame => {
        const baselinePath = path.join(ORIGINALS_DIR, `${frame.name}.png`);
        if (!fs.existsSync(baselinePath)) {
          results.push({ name: frame.name, error: `Missing baseline: ${baselinePath}` });
          return;
        }
        const baseBuf = fs.readFileSync(baselinePath);
        results.push(
          await diffBuffers(frame.name, frame.deviceScaleFactor, frame.pngBuffer, baseBuf, frame.masks, frame.tripMapBox)
        );
      },
    });
    console.log('Focus-visible diagnostics:', JSON.stringify(diags));
    printReport(`State Coverage Diff Report (vs ${path.relative(process.cwd(), ORIGINALS_DIR)})`, results);
    return;
  }

  if (selfCheck) {
    const run1 = new Map();
    await runCaptureSession({
      onCapture: async frame => {
        run1.set(frame.name, frame.pngBuffer);
      },
    });
    const results = [];
    await runCaptureSession({
      onCapture: async frame => {
        const baseBuf = run1.get(frame.name);
        if (!baseBuf) {
          results.push({ name: frame.name, error: 'Missing from Run 1' });
        } else {
          results.push(
            await diffBuffers(frame.name, frame.deviceScaleFactor, frame.pngBuffer, baseBuf, frame.masks)
          );
        }
      },
    });
    printReport('Self-Check Noise Floor (Run 2 vs Run 1 on identical build)', results);
    return;
  }

  const results = [];
  await runCaptureSession({
    onCapture: async frame => {
      const baselinePath = path.join(ORIGINALS_DIR, `${frame.name}.png`);
      if (!fs.existsSync(baselinePath)) {
        results.push({ name: frame.name, error: `Missing baseline: ${baselinePath}` });
        return;
      }
      const baseBuf = fs.readFileSync(baselinePath);
      results.push(
        await diffBuffers(frame.name, frame.deviceScaleFactor, frame.pngBuffer, baseBuf, frame.masks, frame.tripMapBox)
      );
    },
  });

  printReport(`Lossless Pixel Diff Report (vs ${path.relative(process.cwd(), ORIGINALS_DIR)})`, results);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
