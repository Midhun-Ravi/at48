/**
 * Captures visual regression screenshots for @48 routes and Schedule modals as WebP (quality 82, effort 6).
 *
 * Browser strategy:
 *   1. Launches installed Google Chrome via Playwright (`channel: 'chrome'`).
 *   2. Falls back to Playwright's bundled Chromium if Chrome is unavailable.
 *      To install Playwright Chromium on CI or a fresh machine:
 *        npx playwright install chromium
 *
 * Usage:
 *   npm run shots                                                 # writes WebPs to docs/design/before/
 *   npm run shots -- docs/design/after                            # writes WebPs to docs/design/after/
 *   npm run shots -- --originals=../at48-shots-originals/before   # also writes matching lossless PNGs out-of-repo
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const FROZEN_TIME = new Date('2026-12-01T12:00:00+05:30');
const DEMO_DEP = '2026-12-05T08:00';
const DEMO_RET = '2026-12-06T20:30';
const DEMO_QUERY = `v=1&mode=group&party=2&dep=${encodeURIComponent(DEMO_DEP)}&ret=${encodeURIComponent(DEMO_RET)}&pace=balanced&budget=6000`;
const GUEST_QUERY = `${DEMO_QUERY}&org=Midhun&guest=1`;

const DEFAULT_OUT_DIR = path.resolve(process.cwd(), 'docs/design/before');
const rawArgs = process.argv.slice(2);
const originalsArg = rawArgs.find(a => a.startsWith('--originals='));
const positionalOut = rawArgs.find(a => !a.startsWith('--'));
const OUT_DIR = positionalOut ? path.resolve(process.cwd(), positionalOut) : DEFAULT_OUT_DIR;
const ORIGINALS_DIR = originalsArg
  ? path.resolve(process.cwd(), originalsArg.slice('--originals='.length))
  : null;
const PREVIEW_PORT = 4188;
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}`;

const VIEWPORTS = [
  { width: 375, height: 667, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  { width: 768, height: 1024, deviceScaleFactor: 1, hasTouch: true, isMobile: false },
  { width: 1280, height: 800, deviceScaleFactor: 1, hasTouch: false, isMobile: false },
];

function waitForServer(url, retries = 40) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const poll = () => {
      const req = http.get(url, res => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve();
        } else if (++attempts > retries) {
          reject(new Error(`Server responded with ${res.statusCode}`));
        } else {
          setTimeout(poll, 250);
        }
      });
      req.on('error', err => {
        if (++attempts > retries) {
          reject(new Error(`Preview server unreachable after ${retries} attempts: ${err.message}`));
        } else {
          setTimeout(poll, 250);
        }
      });
    };
    poll();
  });
}

function startPreviewServer() {
  const viteBin = path.resolve(process.cwd(), 'node_modules/vite/bin/vite.js');
  const distDir = path.resolve(process.cwd(), 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error('dist/ directory is missing. Run "npm run build" before capturing screenshots.');
  }

  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort'],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  return child;
}

async function launchBrowser() {
  try {
    return await chromium.launch({ channel: 'chrome', headless: true });
  } catch {
    return await chromium.launch({ headless: true });
  }
}

async function disableAnimationsAndWaitForAssets(page) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        scroll-behavior: auto !important;
      }
    `,
  });

  await page.evaluate(async () => {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const imgs = Array.from(document.querySelectorAll('img')).filter(img => {
      const src = img.getAttribute('src') || '';
      return !src.includes('tile.openstreetmap.org');
    });

    for (const img of imgs) {
      img.scrollIntoView({ behavior: 'instant', block: 'center' });
      if (!img.complete) {
        await new Promise(resolve => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
          setTimeout(resolve, 4000);
        });
      }
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => {});
      }
    }

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    window.scrollTo(0, 0);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function waitForLeafletMap(page, networkLog, isMobileWidth) {
  if (isMobileWidth) {
    const showMapBtn = page.getByRole('button', { name: /Show Map|View Map/i }).first();
    if (await showMapBtn.count()) {
      await showMapBtn.click().catch(() => {});
    }
  }

  const mapContainer = page.locator('.leaflet-container').first();
  if ((await mapContainer.count()) === 0) {
    return { present: false, tilesLoaded: 0, tileErrors: 0, osrmStatus: 'not_rendered' };
  }

  // Wait up to 6s for OSM tiles and OSRM route text to settle
  const deadline = Date.now() + 6000;
  let tilesLoaded = 0;
  let osrmSettled = false;

  while (Date.now() < deadline) {
    const status = await page.evaluate(() => {
      const tileImgs = Array.from(document.querySelectorAll('.leaflet-tile'));
      const loaded = tileImgs.filter(img => img.complete && img.naturalWidth > 0).length;
      const bodyText = document.body.innerText;
      const osrmReady =
        bodyText.includes('Road Route via OSRM') ||
        bodyText.includes('Verified Waypoint Pins Active') ||
        bodyText.includes('Route markers plotted');
      return { loaded, totalTiles: tileImgs.length, osrmReady };
    });

    tilesLoaded = status.loaded;
    osrmSettled = status.osrmReady;

    if (tilesLoaded > 0 && osrmSettled) {
      break;
    }
    await page.waitForTimeout(300);
  }

  // Collapse mobile map again if it was toggled open just to check load? Wait: keeping mobile schedule clean or open?
  // Collapse mobile map back to default state and reset scroll cleanly before asset wait
  if (isMobileWidth) {
    const hideMapBtn = page.getByRole('button', { name: /Hide Map/i }).first();
    if (await hideMapBtn.count()) {
      await hideMapBtn.click().catch(() => {});
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(100);
    }
  }

  return {
    present: true,
    tilesLoaded,
    tileErrors: networkLog.tileErrors,
    osrmFailures: networkLog.osrmFailures,
    osrmSettled,
  };
}

async function prepareHomeRoute(page) {
  const pauseBtn = page.getByRole('button', { name: /Pause animation/i });
  if (await pauseBtn.count()) {
    await pauseBtn.click();
  }
  const step1Btn = page.locator('#how-it-works button', { hasText: 'Step 1' }).first();
  if (await step1Btn.count()) {
    await step1Btn.click();
  }
}

/**
 * Runs the shared Playwright screenshot capture session over the built `dist/` bundle,
 * invoking `onCapture({ name, width, deviceScaleFactor, pngBuffer, masks })` for all 30 views.
 */
export async function runCaptureSession({ onCapture, skipScreenshots = false }) {
  const server = startPreviewServer();
  const mapReports = [];

  try {
    await waitForServer(`${BASE_URL}/`);
    const browser = await launchBrowser();

    try {
      for (const vp of VIEWPORTS) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: vp.deviceScaleFactor,
          hasTouch: vp.hasTouch,
          isMobile: vp.isMobile,
          reducedMotion: 'reduce',
          locale: 'en-IN',
          timezoneId: 'Asia/Kolkata',
        });

        await context.addInitScript(() => {
          const injectFreeze = () => {
            if (document.getElementById('shots-freeze-style')) return;
            const style = document.createElement('style');
            style.id = 'shots-freeze-style';
            style.textContent =
              '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;}';
            (document.head || document.documentElement).appendChild(style);
          };
          if (document.head || document.documentElement) injectFreeze();
          else document.addEventListener('DOMContentLoaded', injectFreeze, { once: true });
        });

        await context.clock.install({ time: FROZEN_TIME });

        const routes = [
          { name: 'home', url: `${BASE_URL}/`, afterLoad: prepareHomeRoute },
          { name: 'plan', url: `${BASE_URL}/plan` },
          { name: 'compare', url: `${BASE_URL}/compare?${DEMO_QUERY}` },
          {
            name: 'schedule-mysuru-organizer',
            url: `${BASE_URL}/schedule/mysuru?${DEMO_QUERY}`,
            isSchedule: true,
          },
          {
            name: 'schedule-mysuru-guest',
            url: `${BASE_URL}/schedule/mysuru?${GUEST_QUERY}`,
            isSchedule: true,
          },
          { name: 'review-mysuru', url: `${BASE_URL}/review/mysuru?${DEMO_QUERY}` },
        ];

        for (const route of routes) {
          const page = await context.newPage();
          const networkLog = { tileErrors: 0, osrmFailures: [] };

          page.on('requestfailed', req => {
            const u = req.url();
            if (u.includes('tile.openstreetmap.org')) networkLog.tileErrors++;
            if (u.includes('router.project-osrm.org')) {
              networkLog.osrmFailures.push(req.failure()?.errorText || 'requestfailed');
            }
          });
          page.on('response', res => {
            const u = res.url();
            if (u.includes('tile.openstreetmap.org') && res.status() >= 400) {
              networkLog.tileErrors++;
            }
            if (u.includes('router.project-osrm.org') && res.status() >= 400) {
              networkLog.osrmFailures.push(`HTTP ${res.status()}`);
            }
          });

          await page.goto(route.url, { waitUntil: 'domcontentloaded' });
          await page.waitForLoadState('networkidle').catch(() => {});

          if (route.afterLoad) {
            await route.afterLoad(page);
          }

          if (route.isSchedule) {
            const mapRes = await waitForLeafletMap(page, networkLog, vp.width < 1024);
            mapReports.push({ route: route.name, width: vp.width, ...mapRes });
          }

          await disableAnimationsAndWaitForAssets(page);

          const masks = await page.evaluate(scale => {
            const boxes = [];
            document.querySelectorAll('.leaflet-container').forEach(el => {
              const r = el.getBoundingClientRect();
              if (r.width > 0 && r.height > 0) {
                boxes.push({
                  x1: Math.floor((r.left + window.scrollX) * scale),
                  y1: Math.floor((r.top + window.scrollY) * scale),
                  x2: Math.ceil((r.right + window.scrollX) * scale),
                  y2: Math.ceil((r.bottom + window.scrollY) * scale),
                });
              }
            });
            return boxes;
          }, vp.deviceScaleFactor);

          const baseFilename = `${route.name}-${vp.width}`;
          await emitCapture(page, onCapture, {
            name: baseFilename,
            width: vp.width,
            deviceScaleFactor: vp.deviceScaleFactor,
            fullPage: true,
            masks,
            skipScreenshots,
          });

          // Capture Schedule modals on 375 and 390 (organizer view)
          if (
            route.name === 'schedule-mysuru-organizer' &&
            (vp.width === 375 || vp.width === 390)
          ) {
            const modalCases = [
              {
                name: 'modal-use-this-time',
                locator: page.locator('button[title="Use available free time to schedule a visit"]').first(),
                closeName: /Cancel/i,
              },
              {
                name: 'modal-edit',
                locator: page.locator('button[title="Edit visit timing & duration"]').first(),
                closeName: /Cancel/i,
              },
              {
                name: 'modal-move',
                locator: page.locator('button[title="Move stop to another day"]').first(),
                closeName: /Cancel/i,
              },
            ];

            for (const mc of modalCases) {
              await mc.locator.scrollIntoViewIfNeeded();
              await mc.locator.click();
              await page.waitForTimeout(150);
              const modalBase = `${mc.name}-${vp.width}`;
              await emitCapture(page, onCapture, {
                name: modalBase,
                width: vp.width,
                deviceScaleFactor: vp.deviceScaleFactor,
                fullPage: false,
                masks: [],
                skipScreenshots,
              });
              await page.getByRole('button', { name: mc.closeName }).last().click();
              await page.waitForTimeout(100);
            }
          }

          await page.close();
        }

        await context.close();
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill('SIGTERM');
  }

  return mapReports;
}

async function createDeterministicContext(browser, vp) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.deviceScaleFactor,
    hasTouch: vp.hasTouch,
    isMobile: vp.isMobile,
    reducedMotion: 'reduce',
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
  });

  await context.addInitScript(() => {
    const injectFreeze = () => {
      if (document.getElementById('shots-freeze-style')) return;
      const style = document.createElement('style');
      style.id = 'shots-freeze-style';
      style.textContent =
        '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;}';
      (document.head || document.documentElement).appendChild(style);
    };
    if (document.head || document.documentElement) injectFreeze();
    else document.addEventListener('DOMContentLoaded', injectFreeze, { once: true });
  });

  await context.clock.install({ time: FROZEN_TIME });
  return context;
}

async function waitTwoFrames(page) {
  await page.evaluate(
    () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  );
}

async function getLeafletMasks(page, scale, includeScrollOffset = true) {
  return page.evaluate(
    ({ s, withScroll }) => {
      const boxes = [];
      const sx = withScroll ? window.scrollX : 0;
      const sy = withScroll ? window.scrollY : 0;
      document.querySelectorAll('.leaflet-container').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          boxes.push({
            x1: Math.floor((r.left + sx) * s),
            y1: Math.floor((r.top + sy) * s),
            x2: Math.ceil((r.right + sx) * s),
            y2: Math.ceil((r.bottom + sy) * s),
          });
        }
      });
      return boxes;
    },
    { s: scale, withScroll: includeScrollOffset }
  );
}

async function getTripMapBox(page, scale, includeScrollOffset = true) {
  return page.evaluate(
    ({ s, withScroll }) => {
      const h2 = Array.from(document.querySelectorAll('h2')).find(el =>
        el.textContent?.includes('Interactive Trip Route & Stops')
      );
      const card = h2?.closest('.rounded-2xl');
      if (!card) return null;
      const wrapper = card.parentElement?.classList.contains('rounded-2xl') ? card.parentElement : card;
      const r = wrapper.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return null;
      const sx = withScroll ? window.scrollX : 0;
      const sy = withScroll ? window.scrollY : 0;
      return {
        x1: Math.floor((r.left + sx) * s),
        y1: Math.floor((r.top + sy) * s),
        x2: Math.ceil((r.right + sx) * s),
        y2: Math.ceil((r.bottom + sy) * s),
      };
    },
    { s: scale, withScroll: includeScrollOffset }
  );
}

async function emitCapture(
  page,
  onCapture,
  { name, width, deviceScaleFactor, fullPage, masks, skipScreenshots }
) {
  const pngBuffer = skipScreenshots
    ? null
    : await page.screenshot({ fullPage, animations: 'disabled' });
  const tripMapBox = await getTripMapBox(page, deviceScaleFactor, fullPage);
  await onCapture({
    name,
    width,
    deviceScaleFactor,
    fullPage,
    pngBuffer,
    masks,
    tripMapBox,
    page,
  });
}

/**
 * Captures extended UI states across all 5 screens (explainer, Compare verdicts/disclosure,
 * Plan validation/SUV, Schedule panels/modal/undo/guest, Review accordions/guest, plus
 * hover/focus-visible on primary & secondary buttons per screen at 375 & 1280).
 * Writes nothing to `docs/design/before/`.
 */
export async function runStateCaptureSession({ onCapture, skipScreenshots = false }) {
  const server = startPreviewServer();
  const diagnostics = [];
  const COMPARE_18H_QUERY = `v=1&mode=group&party=2&dep=${encodeURIComponent(DEMO_DEP)}&ret=${encodeURIComponent('2026-12-06T02:00')}&pace=balanced&budget=6000`;
  const COMPARE_34H_QUERY = `v=1&mode=group&party=2&dep=${encodeURIComponent(DEMO_DEP)}&ret=${encodeURIComponent('2026-12-06T18:00')}&pace=balanced&budget=6000`;

  try {
    await waitForServer(`${BASE_URL}/`);
    const browser = await launchBrowser();

    try {
      for (const vp of [
        { width: 375, height: 667, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
        { width: 1280, height: 800, deviceScaleFactor: 1, hasTouch: false, isMobile: false },
      ]) {
        const context = await createDeterministicContext(browser, vp);
        const page = await context.newPage();

        // 1. HowItWorksAnimation Steps 1–4
        await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await prepareHomeRoute(page);
        await disableAnimationsAndWaitForAssets(page);

        for (const step of [1, 2, 3, 4]) {
          const btn = page.locator('#how-it-works button', { hasText: `Step ${step}` }).first();
          await btn.evaluate(el => {
            if (el instanceof HTMLElement) el.click();
          });
          await page.evaluate(() => {
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
            window.scrollTo(0, 0);
          });
          await waitTwoFrames(page);
          await emitCapture(page, onCapture, {
            name: `state-explainer-step${step}-${vp.width}`,
            width: vp.width,
            deviceScaleFactor: vp.deviceScaleFactor,
            fullPage: true,
            masks: [],
            skipScreenshots,
          });
        }

        // 2. Compare extended states: DestinationGuideModal, "Why this result?" expanded, Not Recommended (18h), Tight (34h)
        await page.goto(`${BASE_URL}/compare?${DEMO_QUERY}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await disableAnimationsAndWaitForAssets(page);

        await page.getByRole('button', { name: /Why this result/i }).first().evaluate(el => {
          if (el instanceof HTMLElement) el.click();
        });
        await waitTwoFrames(page);
        await emitCapture(page, onCapture, {
          name: `state-compare-why-expanded-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: [],
          skipScreenshots,
        });

        await page.getByRole('button', { name: /Explore Guide/i }).first().evaluate(el => {
          if (el instanceof HTMLElement) el.click();
        });
        await waitTwoFrames(page);
        await emitCapture(page, onCapture, {
          name: `state-guide-modal-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: false,
          masks: [],
          skipScreenshots,
        });

        await page.goto(`${BASE_URL}/compare?${COMPARE_18H_QUERY}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await disableAnimationsAndWaitForAssets(page);
        await emitCapture(page, onCapture, {
          name: `state-compare-not-recommended-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: [],
          skipScreenshots,
        });

        await page.goto(`${BASE_URL}/compare?${COMPARE_34H_QUERY}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await disableAnimationsAndWaitForAssets(page);
        await emitCapture(page, onCapture, {
          name: `state-compare-tight-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: [],
          skipScreenshots,
        });

        // 3. Review extended states: each accordion expanded + guest variant
        const reviewAccordions = ['fleet', 'itinerary', 'places', 'summary'];
        for (let idx = 0; idx < reviewAccordions.length; idx++) {
          await page.goto(`${BASE_URL}/review/mysuru?${DEMO_QUERY}`, { waitUntil: 'domcontentloaded' });
          await page.waitForLoadState('networkidle').catch(() => {});
          await disableAnimationsAndWaitForAssets(page);
          await page.locator('details summary').nth(idx).evaluate(el => {
            if (el instanceof HTMLElement) el.click();
          });
          await page.evaluate(() => {
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
            window.scrollTo(0, 0);
          });
          await waitTwoFrames(page);
          await emitCapture(page, onCapture, {
            name: `state-review-accordion-${reviewAccordions[idx]}-${vp.width}`,
            width: vp.width,
            deviceScaleFactor: vp.deviceScaleFactor,
            fullPage: true,
            masks: [],
            skipScreenshots,
          });
        }

        await page.goto(`${BASE_URL}/review/mysuru?${GUEST_QUERY}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await disableAnimationsAndWaitForAssets(page);
        await emitCapture(page, onCapture, {
          name: `state-review-guest-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: [],
          skipScreenshots,
        });

        await page.goto(`${BASE_URL}/review/coorg-madikeri?${COMPARE_34H_QUERY}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await disableAnimationsAndWaitForAssets(page);
        await emitCapture(page, onCapture, {
          name: `state-review-tight-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: [],
          skipScreenshots,
        });

        await page.goto(`${BASE_URL}/review/ooty?${COMPARE_18H_QUERY}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await disableAnimationsAndWaitForAssets(page);
        await emitCapture(page, onCapture, {
          name: `state-review-not-recommended-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: [],
          skipScreenshots,
        });

        // 4. Plan extended states: Group Size 6 (Large SUV pill) + Validation Error (return before departure)
        await page.goto(`${BASE_URL}/plan`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await disableAnimationsAndWaitForAssets(page);
        await page.getByRole('button', { name: /6 \(SUV\)/i }).first().evaluate(el => {
          if (el instanceof HTMLElement) el.click();
        });
        await waitTwoFrames(page);
        await emitCapture(page, onCapture, {
          name: `state-plan-group6-suv-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: [],
          skipScreenshots,
        });

        await page.locator('[role="grid"] button[aria-label^="2026-12-05"]').first().evaluate(el => {
          if (el instanceof HTMLElement) el.click();
        });
        await page.locator('#ret-time-input').fill('06:00');
        await page.getByRole('button', { name: /Run Reality Check/i }).first().evaluate(el => {
          if (el instanceof HTMLElement) el.click();
        });
        await page.locator('[role="alert"]').first().waitFor({ state: 'visible' });
        await page.evaluate(() => window.scrollTo(0, 0));
        await waitTwoFrames(page);
        await emitCapture(page, onCapture, {
          name: `state-plan-validation-error-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: [],
          skipScreenshots,
        });

        // 5. Schedule extended states: Pitstops drawer, Delay drawer, Transfer modal, Undo toast, Guest banner
        await page.goto(`${BASE_URL}/schedule/mysuru?${DEMO_QUERY}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await waitForLeafletMap(page, { tileErrors: 0, osrmFailures: [] }, vp.width < 1024);
        await disableAnimationsAndWaitForAssets(page);

        await page.getByRole('button', { name: /Verified Highway Pitstops/i }).first().evaluate(el => {
          if (el instanceof HTMLElement) el.click();
        });
        await waitTwoFrames(page);
        await emitCapture(page, onCapture, {
          name: `state-schedule-pitstops-open-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: await getLeafletMasks(page, vp.deviceScaleFactor, true),
          skipScreenshots,
        });

        await page.getByRole('button', { name: /What if the drive takes longer/i }).first().evaluate(el => {
          if (el instanceof HTMLElement) el.click();
        });
        await waitTwoFrames(page);
        await emitCapture(page, onCapture, {
          name: `state-schedule-delay-open-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: await getLeafletMasks(page, vp.deviceScaleFactor, true),
          skipScreenshots,
        });

        await page.locator('button[title="Review / Adjust local transfer allowance"]').first().evaluate(el => {
          if (el instanceof HTMLElement) el.click();
        });
        await waitTwoFrames(page);
        await emitCapture(page, onCapture, {
          name: `state-schedule-transfer-modal-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: false,
          masks: [],
          skipScreenshots,
        });
        await page.getByRole('button', { name: /Cancel/i }).last().click();
        await waitTwoFrames(page);

        if (vp.width === 1280) {
          const modal1280Cases = [
            {
              name: 'state-modal-use-this-time-1280',
              locator: page.locator('button[title="Use available free time to schedule a visit"]').first(),
            },
            {
              name: 'state-modal-edit-1280',
              locator: page.locator('button[title="Edit visit timing & duration"]').first(),
            },
            {
              name: 'state-modal-move-1280',
              locator: page.locator('button[title="Move stop to another day"]').first(),
            },
          ];
          for (const mc of modal1280Cases) {
            await mc.locator.evaluate(el => {
              if (el instanceof HTMLElement) el.click();
            });
            await waitTwoFrames(page);
            await emitCapture(page, onCapture, {
              name: mc.name,
              width: vp.width,
              deviceScaleFactor: vp.deviceScaleFactor,
              fullPage: false,
              masks: [],
              skipScreenshots,
            });
            await page.getByRole('button', { name: /Cancel/i }).last().click();
            await waitTwoFrames(page);
          }
        }

        await page.locator('button[title="Remove stop"]').first().evaluate(el => {
          if (el instanceof HTMLElement) el.click();
        });
        await page.evaluate(() => window.scrollTo(0, 0));
        await waitTwoFrames(page);
        await emitCapture(page, onCapture, {
          name: `state-schedule-undo-toast-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: false,
          masks: await getLeafletMasks(page, vp.deviceScaleFactor, false),
          skipScreenshots,
        });

        await page.goto(`${BASE_URL}/schedule/mysuru?${GUEST_QUERY}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await waitForLeafletMap(page, { tileErrors: 0, osrmFailures: [] }, vp.width < 1024);
        await disableAnimationsAndWaitForAssets(page);
        await emitCapture(page, onCapture, {
          name: `state-schedule-guest-banner-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: await getLeafletMasks(page, vp.deviceScaleFactor, true),
          skipScreenshots,
        });

        await page.goto(`${BASE_URL}/schedule/coorg-madikeri?${COMPARE_34H_QUERY}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await waitForLeafletMap(page, { tileErrors: 0, osrmFailures: [] }, vp.width < 1024);
        await disableAnimationsAndWaitForAssets(page);
        await emitCapture(page, onCapture, {
          name: `state-schedule-tight-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: await getLeafletMasks(page, vp.deviceScaleFactor, true),
          skipScreenshots,
        });

        await page.goto(`${BASE_URL}/schedule/ooty?${COMPARE_18H_QUERY}`, { waitUntil: 'domcontentloaded' });
        await page.waitForLoadState('networkidle').catch(() => {});
        await waitForLeafletMap(page, { tileErrors: 0, osrmFailures: [] }, vp.width < 1024);
        await disableAnimationsAndWaitForAssets(page);
        await emitCapture(page, onCapture, {
          name: `state-schedule-not-recommended-${vp.width}`,
          width: vp.width,
          deviceScaleFactor: vp.deviceScaleFactor,
          fullPage: true,
          masks: await getLeafletMasks(page, vp.deviceScaleFactor, true),
          skipScreenshots,
        });

        // 6. Interactive :hover and :focus-visible on one primary & one secondary button per screen
        const perScreenTargets = [
          {
            label: 'cta-primary',
            url: `${BASE_URL}/`,
            locator: p => p.getByRole('button', { name: /Plan Weekend Road Trip/i }).first(),
          },
          {
            label: 'cta-secondary',
            url: `${BASE_URL}/`,
            locator: p => p.getByRole('button', { name: /How It Works/i }).last(),
          },
          {
            label: 'plan-primary',
            url: `${BASE_URL}/plan`,
            locator: p => p.getByRole('button', { name: /Run Reality Check/i }).first(),
          },
          {
            label: 'plan-secondary',
            url: `${BASE_URL}/plan`,
            locator: p => p.getByRole('button', { name: /Solo/i }).first(),
          },
          {
            label: 'compare-primary',
            url: `${BASE_URL}/compare?${DEMO_QUERY}`,
            locator: p => p.getByRole('button', { name: /Explore This Trip/i }).first(),
          },
          {
            label: 'compare-secondary',
            url: `${BASE_URL}/compare?${DEMO_QUERY}`,
            locator: p => p.getByRole('button', { name: /Why this result/i }).first(),
          },
          {
            label: 'schedule-primary',
            url: `${BASE_URL}/schedule/mysuru?${DEMO_QUERY}`,
            isSchedule: true,
            locator: p => p.locator('a:visible, button:visible').filter({ hasText: /Review & Share/i }).first(),
          },
          {
            label: 'schedule-secondary',
            url: `${BASE_URL}/schedule/mysuru?${DEMO_QUERY}`,
            isSchedule: true,
            locator: p => p.getByRole('button', { name: /Move Activity/i }).first(),
          },
          {
            label: 'review-primary',
            url: `${BASE_URL}/review/mysuru?${DEMO_QUERY}`,
            locator: p => p.getByRole('button', { name: /Share Trip \(Copy Link\)/i }).first(),
          },
          {
            label: 'review-secondary',
            url: `${BASE_URL}/review/mysuru?${DEMO_QUERY}`,
            locator: p => p.getByRole('button', { name: /Save Trip \(This Device\)/i }).first(),
          },
        ];

        const extraTargets = vp.width === 1280
          ? [
              {
                label: 'cta-ink',
                url: `${BASE_URL}/`,
                locator: p => p.getByRole('button', { name: /Compare Escapes/i }).first(),
              },
              {
                label: 'nav-header-destinations',
                url: `${BASE_URL}/`,
                locator: p => p.locator('header a', { hasText: 'Destinations' }).first(),
              },
              {
                label: 'calendar-day-12',
                url: `${BASE_URL}/plan`,
                locator: p => p.locator('[role="grid"] button[aria-label^="2026-12-12"]').first(),
              },
            ]
          : [
              {
                label: 'nav-bottom-explore',
                url: `${BASE_URL}/`,
                noCenterScroll: true,
                locator: p => p.locator('nav[aria-label="Mobile Navigation"] button', { hasText: 'Explore' }).first(),
              },
            ];

        for (const target of [...perScreenTargets, ...extraTargets]) {
          await page.goto(target.url, { waitUntil: 'domcontentloaded' });
          await page.waitForLoadState('networkidle').catch(() => {});
          if (target.url === `${BASE_URL}/`) await prepareHomeRoute(page);
          if (target.isSchedule) {
            await waitForLeafletMap(page, { tileErrors: 0, osrmFailures: [] }, vp.width < 1024);
          }
          await disableAnimationsAndWaitForAssets(page);

          const loc = target.locator(page);
          if (!target.noCenterScroll) {
            await loc.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          }
          const vpMasks = target.isSchedule
            ? await getLeafletMasks(page, vp.deviceScaleFactor, false)
            : [];

          await loc.hover();
          await waitTwoFrames(page);
          await emitCapture(page, onCapture, {
            name: `state-hover-${target.label}-${vp.width}`,
            width: vp.width,
            deviceScaleFactor: vp.deviceScaleFactor,
            fullPage: false,
            masks: vpMasks,
            skipScreenshots,
          });

          await page.mouse.move(0, 0);
          await page.keyboard.press('Tab');
          await loc.focus();
          await waitTwoFrames(page);
          const fvActive = await loc.evaluate(el => el.matches(':focus-visible'));
          diagnostics.push({ target: target.label, width: vp.width, focusVisibleMatched: fvActive });
          await emitCapture(page, onCapture, {
            name: `state-focus-${target.label}-${vp.width}`,
            width: vp.width,
            deviceScaleFactor: vp.deviceScaleFactor,
            fullPage: false,
            masks: vpMasks,
            skipScreenshots,
          });
        }

        await page.close();
        await context.close();
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill('SIGTERM');
  }

  return diagnostics;
}

export async function captureMapCrops(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const server = startPreviewServer();
  const saved = [];
  try {
    await waitForServer(`${BASE_URL}/`);
    const browser = await launchBrowser();
    try {
      for (const vp of [
        { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
        { width: 1280, height: 800, deviceScaleFactor: 1, hasTouch: false, isMobile: false },
      ]) {
        const ctx = await createDeterministicContext(browser, vp);
        const page = await ctx.newPage();
        await page.goto(
          `${BASE_URL}/schedule/coorg-madikeri?${DEMO_QUERY}&stops=maddur-tiffanys,kamat-lokaruchi,shivalli-channapatna`,
          { waitUntil: 'domcontentloaded' }
        );
        await page.waitForLoadState('networkidle').catch(() => {});
        if (vp.isMobile) {
          await page.getByRole('button', { name: /Show Map|View Map/i }).first().click();
        }
        await page.waitForSelector('.leaflet-container');
        await page.waitForSelector('.at48-pin-label');
        await page.waitForTimeout(2500);
        // Hide floating BottomNav so it never overlaps the map crop
        await page.evaluate(() => {
          document.querySelectorAll('nav[aria-label="Mobile Navigation"]').forEach(el => {
            if (el instanceof HTMLElement) el.style.display = 'none';
          });
        });
        await waitTwoFrames(page);
        const destFile = path.join(outDir, `coorg-3stops-${vp.width}.png`);
        await page.locator('.leaflet-container').first().screenshot({ path: destFile, animations: 'disabled' });
        saved.push(destFile);
        await ctx.close();
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill('SIGTERM');
  }
  return saved;
}

async function main() {
  const mapCropsArg = rawArgs.find(a => a.startsWith('--map-crops='));
  if (mapCropsArg) {
    const cropDir = path.resolve(process.cwd(), mapCropsArg.slice('--map-crops='.length));
    const files = await captureMapCrops(cropDir);
    console.log('Saved clean map crops:', files);
    return;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  if (ORIGINALS_DIR) {
    fs.mkdirSync(ORIGINALS_DIR, { recursive: true });
  }
  const capturedFiles = [];

  const mapReports = await runCaptureSession({
    onCapture: async ({ name, pngBuffer }) => {
      const filepath = path.join(OUT_DIR, `${name}.webp`);
      await sharp(pngBuffer).webp({ quality: 82, effort: 6 }).toFile(filepath);
      if (ORIGINALS_DIR) {
        fs.writeFileSync(path.join(ORIGINALS_DIR, `${name}.png`), pngBuffer);
      }
      capturedFiles.push(filepath);
    },
  });

  let totalBytes = 0;
  for (const f of capturedFiles) {
    totalBytes += fs.statSync(f).size;
  }

  console.log(`\nCaptured ${capturedFiles.length} screenshots into ${path.relative(process.cwd(), OUT_DIR)}:`);
  for (const f of capturedFiles) {
    const kb = (fs.statSync(f).size / 1024).toFixed(1);
    console.log(`  - ${path.basename(f)} (${kb} KB)`);
  }

  console.log('\nMap / Tile / OSRM diagnostics:');
  for (const r of mapReports) {
    console.log(
      `  - ${r.route} @ ${r.width}px: present=${r.present}, tilesLoaded=${r.tilesLoaded}, tileErrors=${r.tileErrors}, osrmSettled=${r.osrmSettled}, osrmFailures=${JSON.stringify(r.osrmFailures)}`
    );
  }

  const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(`\nTotal screenshot size: ${totalMb} MB (${totalBytes} bytes)`);
  if (totalBytes > 6 * 1024 * 1024) {
    console.log('NOTE: Total exceeds 6 MB budget. Report to Product Owner before committing.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
