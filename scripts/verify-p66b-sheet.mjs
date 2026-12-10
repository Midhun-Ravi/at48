import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const require = createRequire(path.resolve(process.cwd(), 'package.json'));
const { chromium } = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;

const PORT = 4244;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve(process.cwd(), '../at48-shots-originals/p6-6b');
const TRIP_PATH =
  '/schedule/mysuru?v=1&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000';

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
        if (++n > retries) reject(new Error('Preview timeout'));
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

async function waitTripReady(page) {
  await page.goto(`${BASE_URL}${TRIP_PATH}`, { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(document.querySelector('h1')?.textContent?.trim()), {
    timeout: 10000,
  });
  await page.waitForSelector('.leaflet-container', { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
}

async function assertMapControlsVisible(page, snapLabel, vpLabel) {
  const res = await page.evaluate(() => {
    const stage = document.querySelector('[data-trip-stage]');
    const sheet = document.querySelector('[data-trip-sheet]');
    const zoomIn = document.querySelector('.leaflet-control-zoom-in');
    const zoomOut = document.querySelector('.leaflet-control-zoom-out');
    const attrib = document.querySelector('.leaflet-control-attribution');
    const attribLink = attrib?.querySelector('a');
    if (!stage || !sheet || !zoomIn || !zoomOut || !attrib || !attribLink) {
      return { ok: false, reason: 'missing stage, sheet, zoom, or attribution' };
    }
    const sr = stage.getBoundingClientRect();
    const hr = sheet.getBoundingClientRect();
    const zrIn = zoomIn.getBoundingClientRect();
    const zrOut = zoomOut.getBoundingClientRect();
    const ar = attrib.getBoundingClientRect();
    const alr = attribLink.getBoundingClientRect();

    const hitTest = r => {
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      return document.elementFromPoint(cx, cy);
    };

    const hIn = hitTest(zrIn);
    const hOut = hitTest(zrOut);
    const hAttr = hitTest(alr);
    const hitBySheet = el => Boolean(el && (el === sheet || sheet.contains(el)));

    const visibleMapHeight = hr.top - sr.top;

    return {
      ok:
        zrIn.top >= sr.top - 0.5 &&
        zrOut.bottom <= hr.top + 0.5 &&
        ar.top >= sr.top - 0.5 &&
        ar.bottom <= hr.top + 0.5 &&
        !hitBySheet(hIn) &&
        !hitBySheet(hOut) &&
        !hitBySheet(hAttr),
      stageHeight: Number(sr.height.toFixed(1)),
      sheetHeight: Number(hr.height.toFixed(1)),
      visibleMapHeight: Number(visibleMapHeight.toFixed(1)),
      visibleMapRatioOfStage: Number((visibleMapHeight / sr.height).toFixed(3)),
      zoomOutBottom: Number(zrOut.bottom.toFixed(1)),
      attribBottom: Number(ar.bottom.toFixed(1)),
      sheetTop: Number(hr.top.toFixed(1)),
      hitZoomIn: hIn?.className || hIn?.tagName || null,
      hitZoomOut: hOut?.className || hOut?.tagName || null,
      hitAttr: hAttr?.tagName || null,
    };
  });
  if (!res.ok) {
    throw new Error(`Map controls/attribution hidden at "${snapLabel}" (${vpLabel}): ${JSON.stringify(res)}`);
  }
  return res;
}

async function checkEfpAndMarkers(page, vpLabel) {
  return page.evaluate(() => {
    let blockedCenter = 0;
    const blockedDetails = [];
    for (const el of document.querySelectorAll(
      'a[href], button, summary, input:not([type="hidden"]), select, [role="button"]'
    )) {
      if (el.closest('.leaflet-container')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let visible = cy >= 0 && cy < window.innerHeight && cx >= 0 && cx < window.innerWidth;
      if (visible) {
        let p = el.parentElement;
        while (p && p !== document.body) {
          const pcs = getComputedStyle(p);
          if (
            pcs.overflowY === 'auto' ||
            pcs.overflowY === 'scroll' ||
            pcs.overflowY === 'hidden' ||
            pcs.overflow === 'hidden'
          ) {
            const pr = p.getBoundingClientRect();
            if (cy < pr.top || cy > pr.bottom || cx < pr.left || cx > pr.right) {
              visible = false;
              break;
            }
          }
          p = p.parentElement;
        }
      }
      if (visible) {
        const hit = document.elementFromPoint(cx, cy);
        if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) {
          blockedCenter++;
          blockedDetails.push({
            text: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40),
            hit: hit.tagName + (hit.className ? '.' + String(hit.className).slice(0, 30) : ''),
          });
        }
      }
    }

    const badMarkerTabs = [];
    for (const m of document.querySelectorAll('.leaflet-marker-icon, .leaflet-interactive')) {
      if (m.tabIndex >= 0) {
        badMarkerTabs.push(m.className || m.tagName);
      }
    }

    const legacyToggleCount = Array.from(document.querySelectorAll('button')).filter(b =>
      /^(Map View|Stop List|Show Map|Hide Map)$/i.test(b.textContent?.trim() || '')
    ).length;

    return { blockedCenter, blockedDetails, badMarkerTabs, legacyToggleCount };
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const server = startPreview();
  let browser;
  try {
    await waitForServer(BASE_URL);
    browser = await launchBrowser();

    // 1. Mobile touch, drag, keyboard, inner scroll vs pan, attribution, focus order & axe across 375x667
    {
      const ctx = await browser.newContext({
        viewport: { width: 375, height: 667 },
        isMobile: true,
        hasTouch: true,
      });
      const page = await ctx.newPage();
      await waitTripReady(page);

      const efp375 = await checkEfpAndMarkers(page, '375x667');
      if (efp375.blockedCenter !== 0 || efp375.badMarkerTabs.length > 0 || efp375.legacyToggleCount > 0) {
        throw new Error(`Failed 375 checks: ${JSON.stringify(efp375)}`);
      }

      // Check initial half + axe + controls visible + capture
      const halfInfo = await assertMapControlsVisible(page, 'half', '375x667');
      const axeHalf = await new AxeBuilder({ page }).analyze();
      if (axeHalf.violations.length > 0) {
        throw new Error(`Axe failed at half: ${JSON.stringify(axeHalf.violations)}`);
      }
      await page.screenshot({ path: path.join(OUT_DIR, 'schedule-375.png') });
      await page.screenshot({ path: path.join(OUT_DIR, 'trip-half-375.png') });

      // Inner sheet scroll must NOT pan map or scroll outer window
      const beforeScroll = await page.evaluate(() => ({
        winY: window.scrollY,
        transform: document.querySelector('.leaflet-map-pane')?.getAttribute('style') || '',
      }));
      await page.evaluate(() => {
        const scroller = document.querySelector('[data-sheet-scroll]');
        if (scroller) scroller.scrollTop = 180;
      });
      await page.waitForTimeout(80);
      const afterScroll = await page.evaluate(() => ({
        winY: window.scrollY,
        sheetScrollTop: document.querySelector('[data-sheet-scroll]')?.scrollTop || 0,
        transform: document.querySelector('.leaflet-map-pane')?.getAttribute('style') || '',
      }));
      if (afterScroll.sheetScrollTop <= 0 || afterScroll.winY !== 0 || afterScroll.transform !== beforeScroll.transform) {
        throw new Error(`Scroll/pan isolation failed: ${JSON.stringify({ beforeScroll, afterScroll })}`);
      }
      await page.evaluate(() => {
        const scroller = document.querySelector('[data-sheet-scroll]');
        if (scroller) scroller.scrollTop = 0;
      });

      // Keyboard ArrowUp -> full, axe, controls, screenshot
      await page.locator('[data-sheet-handle]').focus();
      await page.keyboard.press('ArrowUp');
      await page.waitForTimeout(260);
      const snapAfterUp = await page.getAttribute('[data-trip-sheet]', 'data-sheet-snap');
      if (snapAfterUp !== 'full') throw new Error(`Expected full after ArrowUp, got ${snapAfterUp}`);
      const fullInfo = await assertMapControlsVisible(page, 'full', '375x667');
      const axeFull = await new AxeBuilder({ page }).analyze();
      if (axeFull.violations.length > 0) {
        throw new Error(`Axe failed at full: ${JSON.stringify(axeFull.violations)}`);
      }
      await page.screenshot({ path: path.join(OUT_DIR, 'trip-full-375.png') });

      // Keyboard ArrowDown -> half -> ArrowDown -> peek, axe, controls, screenshot
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(260);
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(260);
      const snapAfterDown2 = await page.getAttribute('[data-trip-sheet]', 'data-sheet-snap');
      if (snapAfterDown2 !== 'peek') throw new Error(`Expected peek after ArrowDownx2, got ${snapAfterDown2}`);
      const peekInfo = await assertMapControlsVisible(page, 'peek', '375x667');
      const axePeek = await new AxeBuilder({ page }).analyze();
      if (axePeek.violations.length > 0) {
        throw new Error(`Axe failed at peek: ${JSON.stringify(axePeek.violations)}`);
      }
      await page.screenshot({ path: path.join(OUT_DIR, 'trip-peek-375.png') });

      // Pointer drag handle up from peek -> half/full
      const hBox = await page.locator('[data-sheet-handle]').boundingBox();
      await page.mouse.move(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(hBox.x + hBox.width / 2, hBox.y - 180, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(260);
      const snapAfterDragUp = await page.getAttribute('[data-trip-sheet]', 'data-sheet-snap');
      if (snapAfterDragUp === 'peek') {
        throw new Error(`Expected drag up to leave peek, got ${snapAfterDragUp}`);
      }

      // Focus order check: handle -> list -> map controls -> BottomNav (zero markers focused, zero trap)
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(200);
      await page.locator('[data-sheet-handle]').focus();
      const tabOrder = [];
      let reachedNav = false;
      for (let i = 0; i < 45; i++) {
        const info = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el) return { role: 'none' };
          if (el.hasAttribute('data-sheet-handle')) return { kind: 'handle' };
          if (el.closest('[data-sheet-scroll]')) return { kind: 'list' };
          if (el.closest('.leaflet-marker-icon, .leaflet-interactive')) return { kind: 'marker' };
          if (el.closest('.leaflet-container')) {
            return { kind: 'map-control', cls: String(el.className || ''), tag: el.tagName };
          }
          if (el.closest('nav[aria-label="Mobile Navigation"]')) return { kind: 'nav' };
          return { kind: 'other', tag: el.tagName };
        });
        tabOrder.push(info.kind);
        if (info.kind === 'marker') {
          throw new Error(`Focus landed on a map marker: ${JSON.stringify(tabOrder)}`);
        }
        if (info.kind === 'nav') {
          reachedNav = true;
          break;
        }
        await page.keyboard.press('Tab');
      }
      const firstHandle = tabOrder.indexOf('handle');
      const firstList = tabOrder.indexOf('list');
      const firstMapCtrl = tabOrder.indexOf('map-control');
      if (
        !reachedNav ||
        firstHandle !== 0 ||
        firstList === -1 ||
        firstMapCtrl === -1 ||
        !(firstHandle < firstList && firstList < firstMapCtrl)
      ) {
        throw new Error(`Invalid focus order: ${JSON.stringify({ firstHandle, firstList, firstMapCtrl, reachedNav, tabOrder })}`);
      }

      console.log('P6-6b 375x667 PASS:', {
        halfInfo,
        fullInfo,
        peekInfo,
        snapAfterDragUp,
        axeCounts: [axeHalf.violations.length, axeFull.violations.length, axePeek.violations.length],
        focusSummary: { firstHandle, firstList, firstMapCtrl, reachedNav },
      });
      await ctx.close();
    }

    // 2. 320x568 tight phone viewport: >=35% map at half, zoom+OSM visible at peek/half/full, efpOccluded=0
    {
      const ctx = await browser.newContext({
        viewport: { width: 320, height: 568 },
        isMobile: true,
        hasTouch: true,
      });
      const page = await ctx.newPage();
      await waitTripReady(page);
      const efp320 = await checkEfpAndMarkers(page, '320x568');
      if (efp320.blockedCenter !== 0 || efp320.badMarkerTabs.length > 0) {
        throw new Error(`Failed 320 checks: ${JSON.stringify(efp320)}`);
      }
      const half320 = await assertMapControlsVisible(page, 'half', '320x568');
      if (half320.visibleMapRatioOfStage < 0.35 || half320.visibleMapHeight / 568 < 0.35) {
        throw new Error(`320x568 map height < 35%: ${JSON.stringify(half320)}`);
      }
      await page.screenshot({ path: path.join(OUT_DIR, 'schedule-320.png') });

      await page.locator('[data-sheet-handle]').focus();
      await page.keyboard.press('ArrowUp');
      await page.waitForTimeout(260);
      const full320 = await assertMapControlsVisible(page, 'full', '320x568');

      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(260);
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(260);
      const peek320 = await assertMapControlsVisible(page, 'peek', '320x568');

      console.log('P6-6b 320x568 PASS:', { half320, full320, peek320, efpOccluded: efp320.blockedCenter });
      await ctx.close();
    }

    // 3. 390x844 mobile viewport
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
      const page = await ctx.newPage();
      await waitTripReady(page);
      const efp390 = await checkEfpAndMarkers(page, '390x844');
      if (efp390.blockedCenter !== 0) {
        throw new Error(`Failed 390 checks: ${JSON.stringify(efp390)}`);
      }
      const half390 = await assertMapControlsVisible(page, 'half', '390x844');
      await page.screenshot({ path: path.join(OUT_DIR, 'schedule-390.png') });
      console.log('P6-6b 390x844 PASS:', { half390, efpOccluded: efp390.blockedCenter });
      await ctx.close();
    }

    // 4. 1280x800 desktop 2-column layout + axe + efpOccluded=0
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      await waitTripReady(page);
      const efp1280 = await checkEfpAndMarkers(page, '1280x800');
      if (efp1280.blockedCenter !== 0 || efp1280.badMarkerTabs.length > 0 || efp1280.legacyToggleCount > 0) {
        throw new Error(`Failed 1280 checks: ${JSON.stringify(efp1280)}`);
      }
      const axeDesktop = await new AxeBuilder({ page }).analyze();
      if (axeDesktop.violations.length > 0) {
        throw new Error(`Axe failed on 1280x800: ${JSON.stringify(axeDesktop.violations)}`);
      }
      await page.screenshot({ path: path.join(OUT_DIR, 'schedule-1280.png'), fullPage: true });
      console.log('P6-6b 1280x800 PASS:', { axe: axeDesktop.violations.length, efpOccluded: efp1280.blockedCenter });
      await ctx.close();
    }
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
}

main().catch(err => {
  console.error('P6-6b SHEET VERIFY FAILED:', err);
  process.exit(1);
});
