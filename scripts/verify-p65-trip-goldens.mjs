import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const require = createRequire(path.resolve(process.cwd(), 'package.json'));
const { chromium } = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;
const sharp = require('sharp');

const ARG1 = process.argv[2] || 'p6-5a';
const IS_RECORD = ARG1 === '--record';
const IS_DUMP = ARG1 === '--dump';
const TAG = IS_RECORD || IS_DUMP ? (process.argv[3] || 'p6-6a') : ARG1;
const BASELINE_TAG = IS_RECORD || IS_DUMP ? '' : (process.argv[3] || 'p6-6a');
const FIXED_CLOCK_ISO = process.env.AT48_CLOCK || '';

const PORT = 4243;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SHOTS_ROOT = path.resolve(process.cwd(), '../at48-shots-originals');
const OUT_DIR = path.join(SHOTS_ROOT, TAG);
const GOLDEN_PATH = path.resolve(process.cwd(), 'src/tests/fixtures/p65-trip-goldens.json');
const SHARE_URLS_FILE = path.join(SHOTS_ROOT, 'share-urls.txt');

const DEFAULT_SCHEDULE_PATH =
  '/schedule/mysuru?v=1&mode=group&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000';

function loadGuestUrl() {
  const txt = fs.readFileSync(SHARE_URLS_FILE, 'utf8');
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^GUEST=(.+)$/);
    if (m) return m[1].trim();
  }
  throw new Error(`Missing GUEST URL in ${SHARE_URLS_FILE}`);
}

function startPreview() {
  const viteBin = path.resolve(process.cwd(), 'node_modules/vite/bin/vite.js');
  return spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    { cwd: process.cwd(), stdio: 'ignore' }
  );
}

function waitForServer(url, retries = 40) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const poll = () => {
      const req = http.get(url, res => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) resolve();
        else if (++n > retries) reject(new Error(`Server ${res.statusCode}`));
        else setTimeout(poll, 200);
      });
      req.on('error', () => {
        if (++n > retries) reject(new Error('Preview server timeout'));
        else setTimeout(poll, 200);
      });
    };
    poll();
  });
}

async function launchBrowser() {
  const args = ['--disable-gpu'];
  try {
    return await chromium.launch({ channel: 'chrome', headless: true, args });
  } catch {
    return await chromium.launch({ headless: true, args });
  }
}

function normalizeShareUrl(fullUrl) {
  const u = new URL(fullUrl);
  return `${u.pathname}${u.search}`.replace(/custom_\d+/g, 'custom_<TS>');
}

async function installClockOverride(context) {
  if (!FIXED_CLOCK_ISO) return;
  const fixedMs = Date.parse(FIXED_CLOCK_ISO);
  if (Number.isNaN(fixedMs)) throw new Error(`Invalid AT48_CLOCK value: ${FIXED_CLOCK_ISO}`);
  await context.addInitScript(ms => {
    const RealDate = Date;
    class FixedDate extends RealDate {
      constructor(...args) {
        super(...(args.length === 0 ? [ms] : args));
      }
      static now() {
        return ms;
      }
    }
    FixedDate.UTC = RealDate.UTC;
    FixedDate.parse = RealDate.parse;
    window.Date = FixedDate;
  }, fixedMs);
}

async function gotoScheduleReady(page, relPath) {
  await page.goto(`${BASE_URL}${relPath}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.locator('h1').first().waitFor({ state: 'visible' });
  await page.waitForTimeout(200);
}

async function captureMapMasks(page) {
  return page.evaluate(() => {
    const rects = [];
    for (const el of document.querySelectorAll('.leaflet-container')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        rects.push({
          x: Math.max(0, Math.floor(r.left) - 2),
          y: Math.max(0, Math.floor(r.top) - 2),
          w: Math.ceil(r.width) + 4,
          h: Math.ceil(r.height) + 4,
        });
      }
    }
    return rects;
  });
}

async function diffPngMasked(fileA, fileB, masks = []) {
  const imgA = await sharp(fileA).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const imgB = await sharp(fileB).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (imgA.info.width !== imgB.info.width || imgA.info.height !== imgB.info.height) {
    return {
      diffPixels: -1,
      reason: `size mismatch ${imgA.info.width}x${imgA.info.height} vs ${imgB.info.width}x${imgB.info.height}`,
    };
  }
  const { width, height } = imgA.info;
  let diffPixels = 0;
  let maskedPixels = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let inMask = false;
      for (const m of masks) {
        if (x >= m.x && x < m.x + m.w && y >= m.y && y < m.y + m.h) {
          inMask = true;
          break;
        }
      }
      if (inMask) {
        maskedPixels++;
        continue;
      }
      const idx = (y * width + x) * 4;
      if (
        imgA.data[idx] !== imgB.data[idx] ||
        imgA.data[idx + 1] !== imgB.data[idx + 1] ||
        imgA.data[idx + 2] !== imgB.data[idx + 2] ||
        imgA.data[idx + 3] !== imgB.data[idx + 3]
      ) {
        diffPixels++;
      }
    }
  }
  return { diffPixels, maskedPixels, totalPixels: width * height };
}

async function captureSnapshot(page, includeDay2 = false) {
  const snap = await page.evaluate(() => {
    const h1 = document.querySelector('h1')?.textContent?.trim() || '';
    const bodyText = document.body.innerText;
    const marginText = bodyText.match(/([+\-−]\d+h(?:\s*\d+m)?\s*spare|[+\-−]\d+m\s*spare|\d+h(?:\s*\d+m)?\s*past your return time|\d+m\s*past your return time)/i)?.[0] || '';
    const undoBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Undo');
    const undoNotice = undoBtn?.parentElement?.querySelector('p')?.textContent?.trim() || null;
    const fieldset = document.querySelector('fieldset');
    const timelineLines = Array.from(document.querySelectorAll('fieldset [data-timeline-list] h2, fieldset [data-timeline-list] h4, fieldset [data-timeline-list] strong, fieldset [data-timeline-list] > div'))
      .map(el => el.innerText.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const dayTabs = Array.from(document.querySelectorAll('button'))
      .map(b => b.textContent?.replace(/\s+/g, ' ').trim() || '')
      .filter(t => /^Day \d+ \(\d+ stops?\)$/.test(t));
    // Extract exact Day 1 cards rendered inside Tab 1 container
    const dayContainer = document.querySelector('fieldset > div.space-y-3\\.5');
    const cards = dayContainer
      ? Array.from(dayContainer.children).map(c => c.innerText.replace(/\s+/g, ' ').trim())
      : [];
    const has24hOrUpperMeridiem = /\b(?:AM|PM|IST)\b/.test(bodyText) || /(?:^|[^\d])(?:1[3-9]|2[0-3]):\d{2}\b|\b0\d:\d{2}\b/.test(bodyText);
    if (has24hOrUpperMeridiem) {
      throw new Error(`Forbidden 24-hour time, AM/PM, or IST found in visible Trip text:\n${bodyText}`);
    }
    return {
      h1,
      marginText,
      undoNotice,
      dayTabs,
      day1Cards: cards,
      isGuestReadOnlyDisabled: Boolean(fieldset && fieldset.hasAttribute('disabled')),
      timelineLineCount: timelineLines.length,
    };
  });

  if (includeDay2) {
    const day2Btn = page.locator('button', { hasText: /^Day 2 \(/ }).first();
    if (await day2Btn.count()) {
      await day2Btn.click();
      await page.waitForTimeout(80);
      snap.day2Cards = await page.evaluate(() => {
        const dayContainer = document.querySelector('fieldset > div.space-y-3\\.5');
        return dayContainer
          ? Array.from(dayContainer.children).map(c => c.innerText.replace(/\s+/g, ' ').trim())
          : [];
      });
      await page.locator('button', { hasText: /^Day 1 \(/ }).first().click();
      await page.waitForTimeout(60);
    }
  }

  return snap;
}

async function readResultShareUrl(page) {
  await page.getByRole('button', { name: 'Review & share →' }).first().click();
  await page.waitForURL('**/review/**');
  const shareUrl = normalizeShareUrl(page.url());
  await page.goBack({ waitUntil: 'load' });
  await page.locator('h1').first().waitFor({ state: 'visible' });
  return shareUrl;
}

async function runGoldenFlows(browser, guestUrl) {
  const flows = {};
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await installClockOverride(ctx);
  const page = await ctx.newPage();

  // 1. Baseline
  await gotoScheduleReady(page, DEFAULT_SCHEDULE_PATH);
  const baseSnap = await captureSnapshot(page, true);
  baseSnap.shareUrl = await readResultShareUrl(page);
  flows.baseline = baseSnap;

  // 2. Skip optional activity -> Undo -> Curated restore (Keep)
  await gotoScheduleReady(page, DEFAULT_SCHEDULE_PATH);
  await page.getByRole('button', { name: 'Remove Devaraja Market Walk' }).click();
  await page.waitForTimeout(80);
  const skipSnap = await captureSnapshot(page);
  skipSnap.shareUrl = await readResultShareUrl(page);
  flows.skipActivity = skipSnap;

  // Undo right after skip
  await gotoScheduleReady(page, DEFAULT_SCHEDULE_PATH);
  await page.getByRole('button', { name: 'Remove Devaraja Market Walk' }).click();
  await page.waitForTimeout(80);
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.waitForTimeout(80);
  const undoSnap = await captureSnapshot(page);
  undoSnap.shareUrl = await readResultShareUrl(page);
  flows.undoSkip = undoSnap;

  // 3. Move Activity ("Move Activity / Make Fit") -> move Mysore Palace or Devaraja Market Walk to Day 2
  await gotoScheduleReady(page, DEFAULT_SCHEDULE_PATH);
  await page.getByRole('button', { name: 'Move Activity / Make Fit' }).click();
  await page.waitForSelector('[role="dialog"]');
  await page.locator('[role="dialog"] button', { hasText: 'Devaraja Market Walk' }).click();
  await page.locator('[role="dialog"] button', { hasText: /^Day 2$/ }).click();
  await page.waitForTimeout(80);
  await page.locator('[role="dialog"] button', { hasText: 'Confirm & Apply Move →' }).click();
  await page.waitForTimeout(100);
  const moveSnap = await captureSnapshot(page, true);
  moveSnap.shareUrl = await readResultShareUrl(page);
  flows.moveActivity = moveSnap;

  // 4. Use This Time -> schedule Custom Spot into evening free time
  await gotoScheduleReady(page, DEFAULT_SCHEDULE_PATH);
  await page.getByRole('button', { name: 'Use This Time' }).first().click();
  await page.waitForSelector('[role="dialog"]');
  await page.locator('#schedule-editor-custom-name').fill('Gourmet Silk Tea');
  await page.waitForTimeout(80);
  await page.locator('[role="dialog"] button', { hasText: 'Confirm & Apply →' }).click();
  await page.waitForTimeout(100);
  const useTimeSnap = await captureSnapshot(page);
  useTimeSnap.shareUrl = await readResultShareUrl(page);
  flows.useThisTime = useTimeSnap;

  // 5. Add Custom Spot tab ("Add Place / Spot")
  await gotoScheduleReady(page, DEFAULT_SCHEDULE_PATH);
  await page.getByRole('button', { name: /Add Place \/ Spot/ }).click();
  await page.locator('input[placeholder="e.g. Silk Store or Cafe"]').fill('Karanji Lake Walk');
  await page.getByRole('button', { name: '+ Add to Day 1' }).click();
  await page.waitForTimeout(100);
  const customSpotSnap = await captureSnapshot(page);
  customSpotSnap.shareUrl = await readResultShareUrl(page);
  flows.addCustomSpot = customSpotSnap;

  // 6. Pitstop toggle (Verified Highway Pitstops -> Maddur Tiffanys)
  await gotoScheduleReady(page, DEFAULT_SCHEDULE_PATH);
  await page.locator('button', { hasText: 'Verified Highway Pitstops' }).click();
  await page.waitForTimeout(80);
  await page.getByRole('button', { name: '+ Add Stop' }).first().click();
  await page.waitForTimeout(80);
  const pitstopSnap = await captureSnapshot(page);
  pitstopSnap.shareUrl = await readResultShareUrl(page);
  flows.pitstopToggle = pitstopSnap;

  // 7. Drive +/-15 ("What if the drive takes longer?")
  await gotoScheduleReady(page, DEFAULT_SCHEDULE_PATH);
  await page.locator('button', { hasText: 'What if the drive takes longer?' }).click();
  await page.waitForTimeout(80);
  await page.getByRole('button', { name: '+15', exact: true }).click();
  await page.waitForTimeout(80);
  const drivePlusSnap = await captureSnapshot(page);
  drivePlusSnap.shareUrl = await readResultShareUrl(page);
  flows.driveAdjustPlus15 = drivePlusSnap;

  await gotoScheduleReady(page, DEFAULT_SCHEDULE_PATH);
  await page.locator('button', { hasText: 'What if the drive takes longer?' }).click();
  await page.waitForTimeout(80);
  await page.getByRole('button', { name: '−15', exact: true }).click();
  await page.waitForTimeout(80);
  const driveMinusSnap = await captureSnapshot(page);
  driveMinusSnap.shareUrl = await readResultShareUrl(page);
  flows.driveAdjustMinus15 = driveMinusSnap;

  // 8. Guest view (?guest=1)
  await gotoScheduleReady(page, guestUrl);
  const guestSnap = await captureSnapshot(page);
  guestSnap.guestPreviewNotice = await page.locator('text=Shared trip preview').isVisible();
  guestSnap.editCopyHref = await page.getByRole('button', { name: 'Edit My Own Copy' }).isVisible();
  flows.guestView = guestSnap;

  await ctx.close();
  return flows;
}

async function assertBodyText12hClean(page, label) {
  const bodyText = await page.evaluate(() => document.body.innerText);
  if (
    /\b(?:AM|PM|IST)\b/.test(bodyText) ||
    /(?:^|[^\d])(?:1[3-9]|2[0-3]):\d{2}\b|\b0\d:\d{2}\b/.test(bodyText)
  ) {
    throw new Error(`12-hour invariant failed while "${label}" was open:\n${bodyText}`);
  }
}

async function captureOpenedScreenshots(browser, guestUrl) {
  const masks = {};

  // Mobile 375x667 states
  const ctx375 = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await installClockOverride(ctx375);
  const p = await ctx375.newPage();

  // Default 375
  await gotoScheduleReady(p, DEFAULT_SCHEDULE_PATH);
  await assertBodyText12hClean(p, 'default-375');
  masks['schedule-375.png'] = await captureMapMasks(p);
  await p.screenshot({ path: path.join(OUT_DIR, 'schedule-375.png'), fullPage: false });

  // Opened Mobile Map 375 (sheet collapsed to peek)
  await p.locator('[data-sheet-handle]').focus();
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(260);
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await assertBodyText12hClean(p, 'mobile-map-375');
  masks['trip-mobile-map-375.png'] = await captureMapMasks(p);
  await p.screenshot({ path: path.join(OUT_DIR, 'trip-mobile-map-375.png'), fullPage: false });
  await p.locator('[data-sheet-handle]').focus();
  await p.keyboard.press('ArrowUp');
  await p.waitForTimeout(260);

  // Opened Add Place tab
  await p.getByRole('button', { name: /Add Place \/ Spot/ }).click();
  await p.waitForTimeout(250);
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await assertBodyText12hClean(p, 'add-place-panel-375');
  masks['trip-panel-addplace-375.png'] = await captureMapMasks(p);
  await p.screenshot({ path: path.join(OUT_DIR, 'trip-panel-addplace-375.png'), fullPage: false });
  await p.getByRole('button', { name: 'Close' }).first().click();

  // Opened Pitstops drawer
  const pitBtn = p.locator('button', { hasText: 'Verified Highway Pitstops' });
  await pitBtn.scrollIntoViewIfNeeded();
  await pitBtn.click();
  await p.waitForTimeout(250);
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await assertBodyText12hClean(p, 'pitstops-drawer-375');
  masks['trip-drawer-pitstops-375.png'] = await captureMapMasks(p);
  await p.screenshot({ path: path.join(OUT_DIR, 'trip-drawer-pitstops-375.png'), fullPage: false });
  await pitBtn.click();

  // Opened Drive adjustment drawer (reload cleanly so scroll height from previous drawer cannot drift)
  await gotoScheduleReady(p, DEFAULT_SCHEDULE_PATH);
  const drvBtn = p.locator('button', { hasText: 'What if the drive takes longer?' });
  await drvBtn.scrollIntoViewIfNeeded();
  await drvBtn.click();
  await p.waitForTimeout(250);
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await assertBodyText12hClean(p, 'drive-drawer-375');
  masks['trip-drawer-drive-375.png'] = await captureMapMasks(p);
  await p.screenshot({ path: path.join(OUT_DIR, 'trip-drawer-drive-375.png'), fullPage: false });

  // Opened Move modal
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.getByRole('button', { name: 'Move Activity / Make Fit' }).click();
  await p.waitForSelector('[role="dialog"]');
  await p.waitForTimeout(120);
  await assertBodyText12hClean(p, 'move-modal-375');
  masks['trip-modal-move-375.png'] = [];
  await p.screenshot({ path: path.join(OUT_DIR, 'trip-modal-move-375.png'), fullPage: false });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(80);

  // Opened Use This Time modal
  await p.getByRole('button', { name: 'Use This Time' }).first().click();
  await p.waitForSelector('[role="dialog"]');
  await p.waitForTimeout(120);
  await assertBodyText12hClean(p, 'visit-modal-custom-375');
  masks['trip-modal-visit-375.png'] = [];
  await p.screenshot({ path: path.join(OUT_DIR, 'trip-modal-visit-375.png'), fullPage: false });
  await p.locator('[role="dialog"] button', { hasText: 'Curated Spot' }).click();
  await p.waitForTimeout(60);
  await assertBodyText12hClean(p, 'visit-modal-curated-375');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(80);

  // Opened Transfer Adjustment modal
  await p.getByRole('button', { name: 'Review / Adjust' }).first().click();
  await p.waitForSelector('[role="dialog"]');
  await p.waitForTimeout(120);
  await assertBodyText12hClean(p, 'transfer-modal-375');
  masks['trip-modal-transfer-375.png'] = [];
  await p.screenshot({ path: path.join(OUT_DIR, 'trip-modal-transfer-375.png'), fullPage: false });
  await p.keyboard.press('Escape');

  // Guest view 375
  await gotoScheduleReady(p, guestUrl);
  await assertBodyText12hClean(p, 'guest-view-375');
  masks['trip-guest-375.png'] = await captureMapMasks(p);
  await p.screenshot({ path: path.join(OUT_DIR, 'trip-guest-375.png'), fullPage: false });
  await ctx375.close();

  // Desktop 1280x800 + Mobile 390x844
  for (const vp of [{ name: 'schedule-390.png', w: 390, h: 844, mob: true }, { name: 'schedule-1280.png', w: 1280, h: 800, mob: false }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.mob, hasTouch: vp.mob, reducedMotion: 'reduce' });
    await installClockOverride(ctx);
    const vpPage = await ctx.newPage();
    await gotoScheduleReady(vpPage, DEFAULT_SCHEDULE_PATH);
    if (!vp.mob) {
      await vpPage.waitForSelector('text=Road Geometry', { timeout: 3000 }).catch(() => {});
    }
    await vpPage.waitForTimeout(300);
    masks[vp.name] = await captureMapMasks(vpPage);
    await vpPage.screenshot({ path: path.join(OUT_DIR, vp.name), fullPage: false });
    await ctx.close();
  }

  return masks;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const guestUrl = loadShareUrlsGuest();
  const server = startPreview();
  const browser = await launchBrowser();

  try {
    await waitForServer(`${BASE_URL}/`);

    const flows = await runGoldenFlows(browser, guestUrl);
    if (IS_DUMP) {
      fs.writeFileSync(path.join(OUT_DIR, 'live-flows.json'), JSON.stringify({ defaultPath: DEFAULT_SCHEDULE_PATH, guestUrl, flows }, null, 2));
      console.log(`[${TAG}] DUMPED ${Object.keys(flows).length} live golden flows to ${path.join(OUT_DIR, 'live-flows.json')}`);
      return;
    }
    const masks = await captureOpenedScreenshots(browser, guestUrl);

    if (IS_RECORD) {
      fs.mkdirSync(path.dirname(GOLDEN_PATH), { recursive: true });
      fs.writeFileSync(GOLDEN_PATH, JSON.stringify({ recordedAt: new Date().toISOString(), defaultPath: DEFAULT_SCHEDULE_PATH, guestUrl, flows, masks }, null, 2));
      console.log(`[${TAG}] RECORDED ${Object.keys(flows).length} golden flows and ${Object.keys(masks).length} masked screenshots.`);
      return;
    }

    const expected = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8'));
    for (const [name, expFlow] of Object.entries(expected.flows)) {
      const gotFlow = flows[name];
      if (!gotFlow) throw new Error(`Missing golden flow "${name}"`);
      if (JSON.stringify(gotFlow) !== JSON.stringify(expFlow)) {
        throw new Error(`Golden mismatch on flow "${name}":\nExpected: ${JSON.stringify(expFlow)}\nReceived: ${JSON.stringify(gotFlow)}`);
      }
      const combinedText = [gotFlow.h1, gotFlow.marginText, gotFlow.undoNotice || '', ...(gotFlow.dayTabs || []), ...(gotFlow.day1Cards || []), ...(gotFlow.day2Cards || [])].join('\n');
      if (/\b(?:AM|PM|IST)\b/.test(combinedText) || /(?:^|[^\d])(?:1[3-9]|2[0-3]):\d{2}\b|\b0\d:\d{2}\b/.test(combinedText)) {
        throw new Error(`Golden invariant failed on "${name}": 24h or AM/PM/IST detected`);
      }
      console.log(`  PASS golden flow: ${name} (12h-clean, shareUrl=${gotFlow.shareUrl || 'n/a'})`);
    }

    if (BASELINE_TAG && BASELINE_TAG !== TAG) {
      const baseDir = path.join(SHOTS_ROOT, BASELINE_TAG);
      for (const fname of Object.keys(masks)) {
        const beforeFile = path.join(baseDir, fname);
        const afterFile = path.join(OUT_DIR, fname);
        const unionMasks = [...(expected.masks?.[fname] || []), ...(masks[fname] || [])];
        const diff = await diffPngMasked(beforeFile, afterFile, unionMasks);
        console.log(`  pixel diff ${fname} (masked=${diff.maskedPixels || 0}px): diffPixels=${diff.diffPixels}`);
        if (diff.diffPixels !== 0) {
          throw new Error(`Visual diff detected on ${fname}: ${JSON.stringify(diff)}`);
        }
      }
    }
  } finally {
    await browser.close();
    server.kill();
  }
}

function loadShareUrlsGuest() {
  return loadGuestUrl();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
