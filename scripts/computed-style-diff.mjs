/**
 * Serializes `getComputedStyle` for every DOM element across all 30 views + 88 extended state views
 * using the shared Playwright capture routines (`capture-shots.mjs`), keying elements by a stable
 * DOM structural path (invariant under class name changes).
 *
 * Usage:
 *   node scripts/computed-style-diff.mjs --save=../at48-shots-originals/computed-styles-88c3148
 *   node scripts/computed-style-diff.mjs --baseline=../at48-shots-originals/computed-styles-88c3148
 */
import fs from 'node:fs';
import path from 'node:path';
import { runCaptureSession, runStateCaptureSession } from './capture-shots.mjs';

const args = process.argv.slice(2);
const saveArg = args.find(a => a.startsWith('--save='));
const baselineArg = args.find(a => a.startsWith('--baseline='));
const modeArg = args.find(a => a.startsWith('--mode='));
const MODE = modeArg ? modeArg.slice('--mode='.length) : 'color';
const OUT_DIR = saveArg ? path.resolve(process.cwd(), saveArg.slice('--save='.length)) : null;
const BASELINE_DIR = baselineArg
  ? path.resolve(process.cwd(), baselineArg.slice('--baseline='.length))
  : path.resolve(process.cwd(), '../at48-shots-originals/computed-styles-88c3148');

const COLOR_PROPS = [
  'color',
  'backgroundColor',
  'backgroundImage',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'outlineColor',
  'boxShadow',
  'textDecorationColor',
  'fill',
  'stroke',
  'opacity',
];

const FONT_PROPS = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'fontVariantNumeric',
  'letterSpacing',
];

const PROPS = MODE === 'font' ? FONT_PROPS : COLOR_PROPS;

function normalizeOklabToSrgb(str) {
  return str.replace(
    /oklab\(([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)(?:\s*\/\s*([\d.]+))?\)/g,
    (_, Ls, as, bs, al) => {
      const L = parseFloat(Ls);
      const a = parseFloat(as);
      const b = parseFloat(bs);
      const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
      const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
      const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
      const l = l_ * l_ * l_;
      const m = m_ * m_ * m_;
      const s = s_ * s_ * s_;
      const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
      const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
      const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
      const toByte = c => {
        const clamped = Math.max(0, Math.min(1, c));
        const enc = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
        return Math.round(enc * 255);
      };
      const r = toByte(lr);
      const g = toByte(lg);
      const bl = toByte(lb);
      const alpha = al === undefined ? 1 : parseFloat(al);
      return alpha === 1 ? `rgb(${r}, ${g}, ${bl})` : `rgba(${r}, ${g}, ${bl}, ${alpha})`;
    }
  );
}

async function dumpPageStyles(page) {
  return page.evaluate(props => {
    const h2 = Array.from(document.querySelectorAll('h2')).find(el =>
      el.textContent?.includes('Interactive Trip Route & Stops')
    );
    const innerCard = h2?.closest('.rounded-2xl');
    const tripMapRoot = innerCard
      ? innerCard.parentElement?.classList.contains('rounded-2xl')
        ? innerCard.parentElement
        : innerCard
      : null;

    const results = [];
    function walk(el, prefix) {
      // Skip ephemeral OSM tile <img> elements whose arrival timing is async
      if (el.closest('.leaflet-tile-pane')) return;
      const inTripMap = Boolean(tripMapRoot && tripMapRoot.contains(el));
      const inButton = Boolean(el.closest('button'));
      const cs = getComputedStyle(el);
      const styles = {};
      for (const p of props) {
        styles[p] = cs[p];
      }
      const r = el.getBoundingClientRect();
      results.push({
        path: prefix,
        tag: el.tagName.toLowerCase(),
        text: (el.textContent || '').trim().slice(0, 40),
        inTripMap,
        inButton,
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        styles,
      });

      const children = Array.from(el.children);
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        const tag = child.tagName.toLowerCase();
        walk(child, `${prefix}>${tag}[${i}]`);
      }
    }
    walk(document.documentElement, 'html[0]');
    return results;
  }, PROPS);
}

async function collectAllViews() {
  const views = new Map();
  const handler = async ({ name, page }) => {
    const dump = await dumpPageStyles(page);
    views.set(name, dump);
  };
  await runCaptureSession({ onCapture: handler, skipScreenshots: true });
  await runStateCaptureSession({ onCapture: handler, skipScreenshots: true });
  return views;
}

async function main() {
  const currentViews = await collectAllViews();

  if (OUT_DIR) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    let totalElements = 0;
    for (const [name, dump] of currentViews.entries()) {
      totalElements += dump.length;
      fs.writeFileSync(path.join(OUT_DIR, `${name}.json`), JSON.stringify(dump));
    }
    console.log(
      `Saved computed styles for ${currentViews.size} views (${totalElements} elements, ${totalElements * PROPS.length} properties) into ${OUT_DIR}`
    );
    return;
  }

  let totalElements = 0;
  let totalProperties = 0;
  let oklabEquivCount = 0;
  const tripMapDiffs = [];
  const approvedLargeSuvDiffs = [];
  const outsideDiffs = [];
  const structuralDiffs = [];

  for (const [name, curDump] of currentViews.entries()) {
    const baseFile = path.join(BASELINE_DIR, `${name}.json`);
    if (!fs.existsSync(baseFile)) {
      structuralDiffs.push({ view: name, reason: `Missing baseline file ${baseFile}` });
      continue;
    }
    const baseDump = JSON.parse(fs.readFileSync(baseFile, 'utf8'));
    const baseByPath = new Map(baseDump.map(item => [item.path, item]));
    const curByPath = new Map(curDump.map(item => [item.path, item]));

    for (const [p, curEl] of curByPath.entries()) {
      const baseEl = baseByPath.get(p);
      if (!baseEl) {
        if (curEl.inTripMap) continue; // TripMap internals changed in Commit 2/2b/e905aa9
        structuralDiffs.push({ view: name, kind: 'added', path: p, text: curEl.text });
        continue;
      }
      totalElements++;
      for (const prop of PROPS) {
        totalProperties++;
        const rawCur = curEl.styles[prop];
        const rawBase = baseEl.styles[prop];
        if (rawCur !== rawBase) {
          const normCur = normalizeOklabToSrgb(rawCur);
          const normBase = normalizeOklabToSrgb(rawBase);
          if (normCur === normBase) {
            if (!curEl.inTripMap && !baseEl.inTripMap) oklabEquivCount++;
            continue;
          }
          const entry = {
            view: name,
            path: p,
            tag: curEl.tag,
            text: curEl.text,
            inButton: Boolean(curEl.inButton),
            rect: curEl.rect,
            prop,
            before: normBase,
            after: normCur,
          };
          if (MODE !== 'font' && (curEl.inTripMap || baseEl.inTripMap)) {
            tripMapDiffs.push(entry);
          } else if (MODE !== 'font' && curEl.text === 'Large SUV' && curEl.tag === 'span') {
            approvedLargeSuvDiffs.push(entry);
          } else {
            outsideDiffs.push(entry);
          }
        }
      }
    }

    for (const [p, baseEl] of baseByPath.entries()) {
      if (!curByPath.has(p) && !baseEl.inTripMap) {
        structuralDiffs.push({ view: name, kind: 'removed', path: p, text: baseEl.text });
      }
    }
  }

  console.log(`\nComputed-Style Diff Summary (vs ${path.relative(process.cwd(), BASELINE_DIR)}):`);
  console.log(`  Views compared:                ${currentViews.size}`);
  console.log(`  Matched elements:              ${totalElements}`);
  console.log(`  Properties compared:           ${totalProperties} (${PROPS.length} per element)`);
  console.log(`  Inside TripMap diffs:          ${tripMapDiffs.length}`);
  console.log(`  OKLab->sRGB identical outside: ${oklabEquivCount}`);
  console.log(`  Commit 2 Large SUV pill diffs: ${approvedLargeSuvDiffs.length}`);
  console.log(`  Unexpected diffs outside map:  ${outsideDiffs.length}`);
  console.log(`  Outside structure diffs:       ${structuralDiffs.length}`);

  if (tripMapDiffs.length > 0) {
    console.log('\nSample TripMap Card property diffs (first 10):');
    for (const d of tripMapDiffs.slice(0, 10)) {
      console.log(`  - ${d.view} ${d.tag} ("${d.text}") ${d.prop}: ${d.before} -> ${d.after}`);
    }
  }

  if (approvedLargeSuvDiffs.length > 0) {
    console.log(`\nCommit 2 GroupSizePicker Large SUV pill diffs (${approvedLargeSuvDiffs.length}):`);
    for (const d of approvedLargeSuvDiffs.slice(0, 8)) {
      console.log(`  - ${d.view} ${d.tag} ("${d.text}") ${d.prop}: ${d.before} -> ${d.after}`);
    }
  }

  if (structuralDiffs.length > 0) {
    console.log('\nStructural diffs outside TripMap:');
    for (const s of structuralDiffs) console.log(`  - ${JSON.stringify(s)}`);
  }

  if (outsideDiffs.length > 0) {
    if (MODE === 'font') {
      const byProp = new Map();
      const categories = {
        fontFamily: 0,
        fontVariantNumeric: 0,
        buttonCascadeRestored: 0,
        mobileFormInput16px: 0,
        mobileOptionInherit16px: 0,
        desktopFormInputRestored: 0,
        other: 0,
      };
      const otherDiffs = [];
      for (const d of outsideDiffs) {
        byProp.set(d.prop, (byProp.get(d.prop) || 0) + 1);
        if (d.prop === 'fontFamily') {
          categories.fontFamily++;
        } else if (d.prop === 'fontVariantNumeric') {
          categories.fontVariantNumeric++;
        } else if (d.tag === 'button' || d.inButton) {
          categories.buttonCascadeRestored++;
        } else if (
          (d.tag === 'input' || d.tag === 'select' || d.tag === 'textarea') &&
          /-(375|390)$/.test(d.view)
        ) {
          categories.mobileFormInput16px++;
        } else if (d.tag === 'option' && /-(375|390)$/.test(d.view)) {
          categories.mobileOptionInherit16px++;
        } else if (d.tag === 'input' || d.tag === 'select' || d.tag === 'textarea' || d.tag === 'option') {
          categories.desktopFormInputRestored++;
        } else {
          categories.other++;
          otherDiffs.push(d);
        }
      }
      console.log('\nFont-Mode Diff Breakdown by Property:', JSON.stringify(Object.fromEntries(byProp)));
      console.log('Font-Mode Diff Breakdown by Category:', JSON.stringify(categories));
      console.log(`Other diffs outside fontFamily / tabular-nums / button-restored / mobile-input (${otherDiffs.length}):`);
      for (const d of otherDiffs.slice(0, 80)) {
        console.log(`  - ${d.view} [${d.tag} "${d.text}"] ${d.prop}: ${d.before} -> ${d.after} (${d.path})`);
      }
      if (otherDiffs.length > 80) {
        console.log(`  ... and ${otherDiffs.length - 80} more`);
      }
      return;
    }
    console.log('\nUNEXPECTED property diffs OUTSIDE TripMap:');
    for (const d of outsideDiffs) {
      console.log(
        `  - ${d.view} [${d.tag} @ ${JSON.stringify(d.rect)} "${d.text}"] ${d.prop}: ${d.before} -> ${d.after} (${d.path})`
      );
    }
    process.exitCode = 1;
  } else {
    console.log('\nPASS: 0 unexpected computed-style differences outside TripMap card.');
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
