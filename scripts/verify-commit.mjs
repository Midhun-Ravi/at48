import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const require = createRequire(path.resolve(process.cwd(), 'package.json'));
const { chromium } = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;
const sharp = require('sharp');

const TAG = process.argv[2] || 'run';
const BASELINE_TAG = process.argv[3] || '';
const PORT = 4242;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SHOTS_ROOT = path.resolve(process.cwd(), '../at48-shots-originals');
const SHARE_URLS_FILE = path.join(SHOTS_ROOT, 'share-urls.txt');
const OUT_DIR = path.join(SHOTS_ROOT, TAG);

function loadShareUrls() {
  const txt = fs.readFileSync(SHARE_URLS_FILE, 'utf8');
  const map = {};
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^(NORMAL|CUSTOM_STOP|GUEST)=(.+)$/);
    if (m) map[m[1]] = m[2].trim();
  }
  if (!map.NORMAL || !map.CUSTOM_STOP || !map.GUEST) {
    throw new Error(`Missing share URLs in ${SHARE_URLS_FILE}`);
  }
  return map;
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
  try {
    return await chromium.launch({ channel: 'chrome', headless: true });
  } catch {
    return await chromium.launch({ headless: true });
  }
}

async function diffPngExact(fileA, fileB) {
  const imgA = await sharp(fileA).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const imgB = await sharp(fileB).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (imgA.info.width !== imgB.info.width || imgA.info.height !== imgB.info.height) {
    return { diffPixels: -1, reason: `size mismatch ${imgA.info.width}x${imgA.info.height} vs ${imgB.info.width}x${imgB.info.height}` };
  }
  let diffPixels = 0;
  for (let i = 0; i < imgA.data.length; i += 4) {
    if (
      imgA.data[i] !== imgB.data[i] ||
      imgA.data[i + 1] !== imgB.data[i + 1] ||
      imgA.data[i + 2] !== imgB.data[i + 2] ||
      imgA.data[i + 3] !== imgB.data[i + 3]
    ) {
      diffPixels++;
    }
  }
  return { diffPixels, totalPixels: imgA.info.width * imgA.info.height };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const shares = loadShareUrls();
  const compareQuery = shares.NORMAL.split('?')[1];
  const routes = [
    { name: 'home', path: '/' },
    { name: 'plan', path: '/plan' },
    { name: 'compare', path: `/compare?${compareQuery}` },
    { name: 'schedule', path: shares.NORMAL },
    { name: 'review', path: `/review/mysuru?${compareQuery}` },
  ];

  const server = startPreview();
  const browser = await launchBrowser();

  try {
    await waitForServer(`${BASE_URL}/`);

    // 1. Replay the 3 saved share URLs with visible-state assertions (verdict, buffer, custom stop)
    console.log(`\n[${TAG}] === 1. REPLAYING 3 SAVED SHARE URLS (VISIBLE STATE) ===`);
    for (const [label, rel] of Object.entries(shares)) {
      const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      await page.goto(`${BASE_URL}${rel}`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.locator('h1, h2').first().waitFor({ state: 'visible' });
      await page.waitForTimeout(200);
      // Expand any collapsed <details> on Review so custom stop & day-by-day summary are visible in UI
      await page.evaluate(() => {
        document.querySelectorAll('details').forEach(d => { d.open = true; });
      });
      await page.waitForTimeout(100);
      const res = await page.evaluate(() => {
        const txt = document.body.innerText;
        const raw = document.body.textContent || '';
        const bufferMatch = txt.match(/(\+?\d+h(?:\s*\d+m)?\s*(?:margin|buffer|spare)?|\+\d+m)/i);
        return {
          invalid: txt.includes("This trip link couldn't be loaded") || txt.includes('Unknown destination'),
          title: document.querySelector('h1, h2')?.textContent?.trim() || '',
          hasComfortable: /comfortable/i.test(txt),
          bufferSample: bufferMatch ? bufferMatch[0].trim() : null,
          hasCustomStop: raw.includes('Heritage Silk House') || txt.includes('Heritage Silk House'),
          hasReadOnlyBanner: /read-only|shared trip|edit my own copy/i.test(txt),
          length: txt.length,
        };
      });
      console.log(`  ${label}: invalid=${res.invalid} comfortable=${res.hasComfortable} buffer="${res.bufferSample}" customStop=${res.hasCustomStop} readOnly=${res.hasReadOnlyBanner}`);
      if (res.invalid || !res.hasComfortable || !res.bufferSample) {
        throw new Error(`Share URL replay visible-state mismatch for ${label}: ${JSON.stringify(res)}`);
      }
      if ((label === 'CUSTOM_STOP' || label === 'GUEST') && !res.hasCustomStop) {
        throw new Error(`Custom stop missing in visible UI for ${label}`);
      }
      if (label === 'GUEST' && !res.hasReadOnlyBanner) {
        throw new Error(`GUEST replay lost read-only banner: ${JSON.stringify(res)}`);
      }
      await ctx.close();
    }

    // 1b. P6-2 Calendar cell >=44x44 by elementFromPoint at 360/375/390 & 320px limit + /plan redirect & org= decoding
    console.log(`\n[${TAG}] === 1b. CALENDAR >=44x44 (elementFromPoint) & P6-2 ROUTE/ORG CHECKS ===`);
    for (const calW of [320, 360, 375, 390]) {
      const ctx = await browser.newContext({ viewport: { width: calW, height: 667 }, isMobile: true, hasTouch: true });
      const p = await ctx.newPage();
      await p.goto(`${BASE_URL}/plan?v=1`, { waitUntil: 'networkidle' });
      const redirectedPath = await p.evaluate(() => location.pathname + location.search);
      if (calW === 375) {
        console.log(`  /plan?v=1 redirected to: ${redirectedPath}`);
        if (!redirectedPath.startsWith('/?')) throw new Error(`Expected /plan redirect to /, got ${redirectedPath}`);
      }
      await p.getByRole('button', { name: 'Pick dates' }).click();
      await p.waitForSelector('[role="group"][aria-label="Month dates"]');
      await p.waitForTimeout(100);
      const calStats = await p.evaluate(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const buttons = Array.from(document.querySelectorAll('[role="group"][aria-label="Month dates"] button'));
        let minW = 999;
        let minH = 999;
        let smallCount = 0;
        let efpFails = 0;
        for (const b of buttons) {
          const r = b.getBoundingClientRect();
          if (r.width < minW) minW = r.width;
          if (r.height < minH) minH = r.height;
          if (r.width < 43.5 || r.height < 43.5) smallCount++;
          b.scrollIntoView({ block: 'center', inline: 'nearest' });
          const br = b.getBoundingClientRect();
          const pts = [
            [br.left + br.width / 2, br.top + br.height / 2],
            [br.left + 4, br.top + 4],
            [br.right - 4, br.bottom - 4],
          ];
          for (const [x, y] of pts) {
            if (x >= 0 && x < window.innerWidth && y >= 0 && y < window.innerHeight) {
              const hit = document.elementFromPoint(x, y);
              if (hit && hit !== b && !b.contains(hit)) efpFails++;
            }
          }
        }
        return { overflow, count: buttons.length, minW: Number(minW.toFixed(1)), minH: Number(minH.toFixed(1)), smallCount, efpFails };
      });
      console.log(`  cal @ ${calW}px: count=${calStats.count} min=${calStats.minW}x${calStats.minH} small=${calStats.smallCount} efpFails=${calStats.efpFails} overflow=${calStats.overflow}`);
      if (calStats.overflow) throw new Error(`Calendar overflowed at ${calW}px`);
      if (calW >= 360 && (calStats.smallCount > 0 || calStats.efpFails > 0)) {
        throw new Error(`Calendar 44x44 elementFromPoint failed at ${calW}px: ${JSON.stringify(calStats)}`);
      }
      if (calW === 375) {
        await p.getByRole('button', { name: /Adjust details/i }).click();
        await p.screenshot({ path: path.join(OUT_DIR, `plan-adjust-375.png`), fullPage: false });
        // Collapse calendar drawer so Tab steps cleanly through When -> Who -> Return -> Adjust -> Input -> Primary CTA
        await p.getByRole('button', { name: 'Pick dates' }).click();

        // Capture real keyboard Tab-focus rings at 375px on a selected chip, an input, and primary CTA
        await p.locator('header a').first().focus();
        let gotChip = false;
        let gotInput = false;
        let gotPrimary = false;
        for (let step = 0; step < 45 && !(gotChip && gotInput && gotPrimary); step++) {
          await p.keyboard.press('Tab');
          const info = await p.evaluate(() => {
            const el = document.activeElement;
            if (!el) return { tag: '', id: '', text: '' };
            return { tag: el.tagName, id: el.id || '', text: (el.textContent || '').trim() };
          });
          if (!gotChip && info.tag === 'BUTTON' && info.text === 'This weekend') {
            await p.locator('button', { hasText: 'This weekend' }).first().scrollIntoViewIfNeeded();
            await p.waitForTimeout(80);
            await p.screenshot({ path: path.join(OUT_DIR, 'focus-selected-chip-375.png'), fullPage: false });
            gotChip = true;
          } else if (!gotInput && info.tag === 'INPUT' && info.id === 'plan-budget-input') {
            await p.locator('#plan-budget-input').evaluate(el => el.scrollIntoView({ block: 'center' }));
            await p.waitForTimeout(80);
            await p.screenshot({ path: path.join(OUT_DIR, 'focus-input-375.png'), fullPage: false });
            gotInput = true;
          } else if (!gotPrimary && info.tag === 'BUTTON' && info.text.includes('See results')) {
            await p.locator('button', { hasText: 'See results' }).first().scrollIntoViewIfNeeded();
            await p.waitForTimeout(80);
            await p.screenshot({ path: path.join(OUT_DIR, 'focus-primary-btn-375.png'), fullPage: false });
            gotPrimary = true;
          }
        }
        if (!gotChip || !gotInput || !gotPrimary) {
          throw new Error(`Tab focus check missed controls: chip=${gotChip} input=${gotInput} primary=${gotPrimary}`);
        }
      }
      await ctx.close();
    }

    // 1c. P6-3 Results interactive behaviour: single Link per card, ⓘ rule, "Why this result?" opens breakdown modal, tight ranking note
    console.log(`\n[${TAG}] === 1c. P6-3 RESULTS INTERACTIVE BEHAVIOUR ===`);
    {
      const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
      const p = await ctx.newPage();
      await p.goto(`${BASE_URL}/compare?${compareQuery}`, { waitUntil: 'networkidle' });
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(150);

      const cardAudit = await p.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('section article'));
        return cards.map(card => {
          const links = Array.from(card.querySelectorAll('a[href]'));
          const whyBtn = Array.from(card.querySelectorAll('button')).find(b => b.textContent?.includes('Why this result?'));
          const infoBtn = card.querySelector('button[aria-label="How Best fit works"]');
          return {
            title: card.querySelector('h2')?.textContent?.trim() || '',
            linkCount: links.length,
            linkAriaLabel: links[0]?.getAttribute('aria-label') || '',
            linkVisibleText: links[0]?.textContent?.trim() || '',
            whyOutsideLink: Boolean(whyBtn && links[0] && !links[0].contains(whyBtn)),
            infoOutsideLink: infoBtn ? Boolean(links[0] && !links[0].contains(infoBtn)) : null,
          };
        });
      });
      console.log('  cards:', JSON.stringify(cardAudit));
      if (cardAudit.length !== 4) throw new Error(`Expected 4 Results cards, got ${cardAudit.length}`);
      for (const c of cardAudit) {
        if (c.linkCount !== 1 || c.linkAriaLabel !== `Plan this trip to ${c.title}` || !c.linkVisibleText.includes('Plan this trip →') || !c.whyOutsideLink) {
          throw new Error(`Results card link structure check failed: ${JSON.stringify(c)}`);
        }
        if (c.infoOutsideLink === false) throw new Error(`Best fit ⓘ must be outside card Link`);
      }

      // Focus first card link via Tab to verify focus ring + screenshot
      const firstCardLink = p.getByRole('link', { name: `Plan this trip to ${cardAudit[0].title}` });
      await firstCardLink.focus();
      await p.waitForTimeout(80);
      await p.screenshot({ path: path.join(OUT_DIR, 'compare-focus-card-375.png'), fullPage: false });

      // Click ⓘ Best fit info button -> stays on /compare, reveals rule
      await p.getByRole('button', { name: 'How Best fit works' }).click();
      const ruleTextVisible = await p.locator('text=Best fit: the place that suits a trip this long').isVisible();
      if (!ruleTextVisible) throw new Error('Best fit rule did not open after clicking ⓘ');

      // Click "Why this result?" -> must open breakdown modal [role="dialog"] without navigating
      await p.getByRole('button', { name: 'Why this result?' }).first().click();
      await p.waitForSelector('[role="dialog"]');
      await p.waitForTimeout(120);
      const modalAxe = await new AxeBuilder({ page: p }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      if (modalAxe.violations.length > 0) throw new Error(`Breakdown modal axe violations: ${modalAxe.violations.length}`);

      const delayBtns = await p.locator('[role="dialog"] [aria-label="One-way delay simulation"] button').allTextContents();
      console.log('  modal delay controls:', JSON.stringify(delayBtns));
      if (JSON.stringify(delayBtns) !== JSON.stringify(['−15', 'Baseline', '+15', '+30', '+60'])) {
        throw new Error(`Unexpected delay buttons: ${JSON.stringify(delayBtns)}`);
      }
      await p.locator('[role="dialog"] button', { hasText: '+30' }).click();
      await p.waitForTimeout(80);
      const hasTradeOff = await p.locator('[role="dialog"]').textContent();
      if (!hasTradeOff?.includes('Trade-Off Impact of +30m delay scenario')) {
        throw new Error('Modal did not live-update Trade-Off Impact when +30 clicked');
      }
      await p.screenshot({ path: path.join(OUT_DIR, 'compare-modal-375.png'), fullPage: false });
      await p.keyboard.press('Escape');
      await p.waitForTimeout(100);
      if (await p.locator('[role="dialog"]').count() !== 0) throw new Error('Modal did not close on Escape');

      // Non-Comfortable top card ranking note check
      await p.goto(`${BASE_URL}/compare?v=1&dep=2026-12-12T10%3A00&ret=2026-12-12T17%3A30&party=2&budget=6000&pace=balanced`, { waitUntil: 'networkidle' });
      await p.waitForTimeout(150);
      const tightBody = await p.evaluate(() => document.body.innerText);
      if (
        tightBody.includes('Best fit') ||
        !tightBody.includes('Nothing fits comfortably in this window. Ranked by how well each place suits a trip this long, then by free time at the destination.')
      ) {
        throw new Error('Tight-top Results page must hide Best fit and show exact ranking explanation');
      }
      await p.screenshot({ path: path.join(OUT_DIR, 'compare-tight-375.png'), fullPage: false });
      // Confirm clicking non-button body/photo of a card navigates via the card's stretched Link
      await p.goto(`${BASE_URL}/compare?${compareQuery}`, { waitUntil: 'networkidle' });
      const secondH2 = p.locator('section article').nth(1).locator('h2');
      await secondH2.evaluate(el => el.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(80);
      const box = await secondH2.boundingBox();
      if (!box) throw new Error('Second card h2 boundingBox missing');
      await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await p.waitForURL('**/schedule/nandi-hills*');
      await ctx.close();
    }

    // 1d. P6-4 Share Screen (/review/:id) interactive behaviour: sticky bar above BottomNav, Save Trip, Guest RSVP
    console.log(`\n[${TAG}] === 1d. P6-4 SHARE INTERACTIVE BEHAVIOUR ===`);
    {
      const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
      const p = await ctx.newPage();
      await p.goto(`${BASE_URL}/review/mysuru?${compareQuery}`, { waitUntil: 'networkidle' });
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(150);

      // Verify sticky Share bar never overlaps BottomNav at top, mid, or bottom scroll
      const stickyClearance = [];
      for (const y of [0, 350, 9999]) {
        await p.evaluate(pos => window.scrollTo(0, pos), y);
        await p.waitForTimeout(80);
        const overlapCheck = await p.evaluate(() => {
          const bar = document.querySelector('[data-sticky-share-bar]');
          const nav = document.querySelector('nav[aria-label="Mobile Navigation"]');
          if (!bar || !nav) return { ok: false, reason: 'missing bar or nav' };
          const barRect = bar.getBoundingClientRect();
          const navTops = [nav.getBoundingClientRect().top, ...Array.from(nav.querySelectorAll('a, button, div')).map(el => el.getBoundingClientRect().top)];
          const navVisualTop = Math.min(...navTops);
          return {
            ok: barRect.bottom <= navVisualTop + 0.5,
            barTop: Number(barRect.top.toFixed(1)),
            barBottom: Number(barRect.bottom.toFixed(1)),
            navVisualTop: Number(navVisualTop.toFixed(1)),
          };
        });
        stickyClearance.push({ y, ...overlapCheck });
        if (!overlapCheck.ok) {
          throw new Error(`Sticky Share bar overlapped BottomNav at scrollY=${y}: ${JSON.stringify(overlapCheck)}`);
        }
      }
      // At bottom scroll, reserved bottom padding keeps Organizer card completely above the fixed Share bar
      const bottomPadCheck = await p.evaluate(() => {
        const bar = document.querySelector('[data-sticky-share-bar]');
        const saveBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Save to this device'));
        if (!bar || !saveBtn) return { ok: false, reason: 'missing bar or saveBtn' };
        const cardBottom = saveBtn.closest('.rounded-2xl')?.getBoundingClientRect().bottom ?? saveBtn.getBoundingClientRect().bottom;
        const barTop = bar.getBoundingClientRect().top;
        return {
          ok: cardBottom <= barTop + 0.5,
          cardBottom: Number(cardBottom.toFixed(1)),
          barTop: Number(barTop.toFixed(1)),
          gapPx: Number((barTop - cardBottom).toFixed(1)),
        };
      });
      if (!bottomPadCheck.ok) {
        throw new Error(`Reserved Share bottom padding insufficient at scrollY=9999: ${JSON.stringify(bottomPadCheck)}`);
      }
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.locator('#organizer-name-input').fill('Ananya');
      await p.getByRole('button', { name: 'Save to this device' }).click();
      await p.waitForTimeout(80);
      const savedTxt = await p.evaluate(() => document.body.innerText);
      if (!savedTxt.includes('Saved on this device')) {
        throw new Error('Save to this device button did not update to Saved on this device');
      }

      // Save-to-device round-trip: reload page, open My Trip, verify saved trip persists in list
      await p.reload({ waitUntil: 'networkidle' });
      await p.waitForTimeout(120);
      await p.getByRole('button', { name: 'My Trip' }).click();
      await p.waitForSelector('[role="dialog"]');
      const myTripDialogText = await p.locator('[role="dialog"]').innerText();
      if (!myTripDialogText.includes('Mysuru') || !myTripDialogText.includes('By Ananya') || !myTripDialogText.includes('2026-12-12 → 2026-12-13')) {
        throw new Error(`Saved trip missing after reload in My Trip modal: ${myTripDialogText}`);
      }
      await p.keyboard.press('Escape');
      await p.waitForTimeout(80);

      // Check ?guest=1 view + axe + validation
      await p.goto(`${BASE_URL}${shares.GUEST.replace('/schedule/', '/review/')}`, { waitUntil: 'networkidle' });
      await p.waitForTimeout(150);
      const guestAxe = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      if (guestAxe.violations.length > 0) {
        throw new Error(`Share guest=1 axe violations: ${JSON.stringify(guestAxe.violations.map(v => v.id))}`);
      }
      await p.getByRole('button', { name: 'Send RSVP via WhatsApp' }).click();
      const guestWarnVisible = await p.locator('text=Please enter your name').isVisible();
      if (!guestWarnVisible) throw new Error('Guest RSVP empty-name validation message did not appear');
      console.log(`  stickyBarClearance=${JSON.stringify(stickyClearance)}, bottomPadCheck=${JSON.stringify(bottomPadCheck)}, saveState=Saved on this device, saveReloadRoundTrip=ok, guestAxe=${guestAxe.violations.length}, guestValidation=${guestWarnVisible}`);
      await p.screenshot({ path: path.join(OUT_DIR, 'review-guest-375.png'), fullPage: false });
      await ctx.close();

      // Multi-viewport elementFromPoint check on Share at scroll=0 (320x568, 375x667, 390x844, 1280x800)
      const efpReport = [];
      for (const vp of [
        { w: 320, h: 568, mob: true },
        { w: 375, h: 667, mob: true },
        { w: 390, h: 844, mob: true },
        { w: 1280, h: 800, mob: false },
      ]) {
        const vpCtx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.mob, hasTouch: vp.mob });
        const vpPage = await vpCtx.newPage();
        await vpPage.goto(`${BASE_URL}/review/mysuru?${compareQuery}`, { waitUntil: 'networkidle' });
        await vpPage.evaluate(() => document.fonts.ready);
        await vpPage.waitForTimeout(150);
        const occluded = await vpPage.evaluate(() => {
          const hits = [];
          for (const el of document.querySelectorAll('a[href], button, summary, input:not([type="hidden"]), select, [role="button"]')) {
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            if (cx >= 0 && cx < window.innerWidth && cy >= 0 && cy < window.innerHeight) {
              const hit = document.elementFromPoint(cx, cy);
              if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) {
                hits.push({
                  tag: el.tagName,
                  id: el.id || null,
                  text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 32),
                  rectTop: Math.round(rect.top),
                  rectBottom: Math.round(rect.bottom),
                  hitTag: hit.tagName,
                });
              }
            }
          }
          return hits;
        });
        efpReport.push({ vp: `${vp.w}x${vp.h}`, occludedCount: occluded.length, occluded });
        await vpCtx.close();
      }
      console.log(`  shareEfpByViewport=${JSON.stringify(efpReport)}`);
      if (efpReport.some(r => r.occludedCount > 0)) {
        throw new Error(`Share elementFromPoint occlusion detected: ${JSON.stringify(efpReport)}`);
      }
    }

    // 2. Capture screenshots + Logo crop + Axe + Contrast Large-Text Audit + Tap Targets + Sub-12px @ 375x667
    console.log(`\n[${TAG}] === 2. AXE, LARGE-TEXT CONTRAST, TYPOGRAPHY & TAP TARGETS (375x667) ===`);
    const logoFiles = {};
    for (const r of routes) {
      const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.locator('h1').first().waitFor({ state: 'visible' });
      await page.waitForTimeout(250);

      await page.screenshot({ path: path.join(OUT_DIR, `${r.name}-375.png`), fullPage: false });
      if (r.name === 'home' || r.name === 'compare') {
        const logoImg = page.locator('header img[alt="@48 Logo"]').first();
        const logoPath = path.join(OUT_DIR, `logo-${r.name}-375.png`);
        await logoImg.screenshot({ path: logoPath });
        logoFiles[`logo-${r.name}-375.png`] = logoPath;
      }

      if (r.name === 'schedule') {
        const freeSlot = page.locator('.border-dashed').first();
        if (await freeSlot.count()) {
          await freeSlot.scrollIntoViewIfNeeded();
          await page.waitForTimeout(100);
          await page.screenshot({ path: path.join(OUT_DIR, `schedule-freetime-375.png`), fullPage: false });
        }
        const showMapBtn = page.getByRole('button', { name: /Show Map/i });
        if (await showMapBtn.count()) {
          await showMapBtn.click();
          await page.waitForSelector('.leaflet-container', { timeout: 5000 }).catch(() => {});
          await page.waitForTimeout(1800);
          const mapEl = page.locator('.leaflet-container').first();
          if (await mapEl.count()) {
            await mapEl.evaluate(el => el.scrollIntoView({ block: 'center' }));
            await page.waitForTimeout(300);
            await mapEl.screenshot({ path: path.join(OUT_DIR, `map-corridor-375.png`) });
          }
          const zoomIn = page.locator('.leaflet-control-zoom-in').first();
          if (await zoomIn.count()) {
            await zoomIn.click();
            await page.waitForTimeout(1200);
          }
          if (await mapEl.count()) {
            await mapEl.screenshot({ path: path.join(OUT_DIR, `map-zoom-375.png`) });
          } else {
            await page.screenshot({ path: path.join(OUT_DIR, `map-zoom-375.png`), fullPage: false });
          }
          const hideMapBtn = page.getByRole('button', { name: /Hide Map/i });
          if (await hideMapBtn.count()) await hideMapBtn.click();
        }
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(100);
      }

      const axeRes = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();

      const domAudit = await page.evaluate(() => {
        function parseRgb(str) {
          const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
          if (!m) return null;
          return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
        }
        function relLum({ r, g, b }) {
          const c = [r, g, b].map(v => {
            const s = v / 255;
            return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          });
          return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        }
        function getBg(el) {
          let cur = el;
          while (cur) {
            const c = parseRgb(getComputedStyle(cur).backgroundColor);
            if (c && c.a > 0.9) return c;
            cur = cur.parentElement;
          }
          return { r: 255, g: 247, b: 240, a: 1 };
        }
        let sub12 = 0;
        const largeTextOnly = [];
        const sizes = {};
        for (const el of document.querySelectorAll('*')) {
          const hasTxt = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent?.trim());
          if (!hasTxt || el.closest('svg') || el.closest('.leaflet-container')) continue;
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          if (cs.display === 'none' || cs.visibility === 'hidden' || rect.width === 0 || rect.height === 0) continue;
          const fs = parseFloat(cs.fontSize);
          const fw = parseInt(cs.fontWeight, 10) || 400;
          sizes[Math.round(fs)] = (sizes[Math.round(fs)] || 0) + 1;
          if (fs < 12) sub12++;

          const fg = parseRgb(cs.color);
          const bg = getBg(el);
          if (fg && bg && fg.a > 0.9) {
            const l1 = relLum(fg);
            const l2 = relLum(bg);
            const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            if (ratio >= 3.0 && ratio < 4.5) {
              const isLarge = fs >= 24 || (fw >= 700 && fs >= 18.66);
              largeTextOnly.push({
                text: el.textContent.trim().slice(0, 32),
                fs: Math.round(fs),
                fw,
                ratio: Number(ratio.toFixed(2)),
                passesAsLargeText: isLarge,
              });
            }
          }
        }

        let smallBox = 0;
        let blockedCenter = 0;
        for (const el of document.querySelectorAll('a[href], button, summary, input:not([type="hidden"]), select, [role="button"]')) {
          if (el.closest('.leaflet-container')) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (rect.width < 43.5 || rect.height < 43.5) smallBox++;
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          let inScrollClip = cy >= 0 && cy < window.innerHeight && cx >= 0 && cx < window.innerWidth;
          if (inScrollClip) {
            let p = el.parentElement;
            while (p && p !== document.body) {
              const pcs = getComputedStyle(p);
              if (pcs.overflowY === 'auto' || pcs.overflowY === 'scroll' || pcs.overflowY === 'hidden' || pcs.overflow === 'hidden') {
                const pr = p.getBoundingClientRect();
                if (cy < pr.top || cy > pr.bottom || cx < pr.left || cx > pr.right) {
                  inScrollClip = false;
                  break;
                }
              }
              p = p.parentElement;
            }
          }
          if (inScrollClip) {
            const hit = document.elementFromPoint(cx, cy);
            if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) {
              blockedCenter++;
            }
          }
        }
        return {
          scrollHeight: document.documentElement.scrollHeight,
          sub12,
          smallBox,
          blockedCenter,
          largeTextOnly,
          sizes,
        };
      });

      console.log(`  ${r.name}: axe=${axeRes.violations.length}, height=${domAudit.scrollHeight}px, sub12=${domAudit.sub12}, smallTargets=${domAudit.smallBox}, efpOccluded=${domAudit.blockedCenter}, largeTextOnly=${JSON.stringify(domAudit.largeTextOnly)}`);

      // BottomNav clearance check at 375x667 when scrolled to the bottom of the screen
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(80);
      const navClearance = await page.evaluate(() => {
        const nav = document.querySelector('nav[aria-label="Mobile Navigation"]');
        const main = document.querySelector('main');
        if (!nav || !main) return { ok: false, reason: 'missing nav or main' };
        const navRect = nav.getBoundingClientRect();
        // Account for the protruding + button inside nav
        const visualTops = [navRect.top, ...Array.from(nav.querySelectorAll('a, button, div')).map(el => el.getBoundingClientRect().top)];
        const navVisualTop = Math.min(...visualTops);
        const rootSection = main.firstElementChild;
        const container = rootSection || main;
        const visibleChildren = Array.from(container.children).filter(el => {
          const cs = getComputedStyle(el);
          return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().height > 0;
        });
        const lastEl = visibleChildren.length > 0 ? visibleChildren[visibleChildren.length - 1] : container;
        // On Results grid/Plan card, inspect deepest visible bottom inside last block
        const lastCards = lastEl.matches('section, div')
          ? Array.from(lastEl.querySelectorAll('article, details, form, div')).filter(el => {
              if (el.closest('.leaflet-container')) return false;
              const pos = getComputedStyle(el).position;
              return pos !== 'sticky' && pos !== 'fixed';
            })
          : [];
        const visibleBottomOf = el => {
          let bottom = el.getBoundingClientRect().bottom;
          let p = el.parentElement;
          while (p && p !== document.body) {
            const pcs = getComputedStyle(p);
            if (
              pcs.overflowY === 'auto' ||
              pcs.overflowY === 'scroll' ||
              pcs.overflowY === 'hidden' ||
              pcs.overflow === 'hidden'
            ) {
              bottom = Math.min(bottom, p.getBoundingClientRect().bottom);
            }
            p = p.parentElement;
          }
          return bottom;
        };
        const deepestBottom = Math.max(
          visibleBottomOf(lastEl),
          ...lastCards.map(el => visibleBottomOf(el))
        );
        const stickyBar = document.querySelector('[data-sticky-share-bar]');
        const stickyBottom = stickyBar ? stickyBar.getBoundingClientRect().bottom : null;
        return {
          ok: deepestBottom <= navVisualTop + 0.5 && (stickyBottom === null || stickyBottom <= navVisualTop + 0.5),
          deepestBottom: Number(deepestBottom.toFixed(1)),
          navVisualTop: Number(navVisualTop.toFixed(1)),
          navBarTop: Number(navRect.top.toFixed(1)),
          gapPx: Number((navVisualTop - deepestBottom).toFixed(1)),
          stickyBottom: stickyBottom === null ? null : Number(stickyBottom.toFixed(1)),
        };
      });
      console.log(`  ${r.name} bottom-clearance @ 375: ${JSON.stringify(navClearance)}`);
      if (!navClearance.ok) {
        throw new Error(`BottomNav overlaps bottom content on ${r.name}: ${JSON.stringify(navClearance)}`);
      }
      await ctx.close();
    }

    // Also capture 390 and 1280 screenshots
    for (const vp of [{ tag: '390', w: 390, h: 844, mob: true }, { tag: '1280', w: 1280, h: 800, mob: false }]) {
      const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.mob, hasTouch: vp.mob });
      const page = await ctx.newPage();
      for (const r of routes) {
        await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        await page.locator('h1').first().waitFor({ state: 'visible' });
        await page.waitForTimeout(150);
        await page.screenshot({ path: path.join(OUT_DIR, `${r.name}-${vp.tag}.png`), fullPage: false });
      }
      await ctx.close();
    }

    // 3. Overflow across 320, 360, 375, 390, 768, 1280
    console.log(`\n[${TAG}] === 3. OVERFLOW AUDIT ===`);
    for (const w of [320, 360, 375, 390, 768, 1280]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 768 ? 667 : 800 }, isMobile: w < 768, hasTouch: w < 768 });
      const page = await ctx.newPage();
      const fails = [];
      for (const r of routes) {
        await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        await page.locator('h1').first().waitFor({ state: 'visible' });
        await page.waitForTimeout(100);
        if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) fails.push(r.name);
      }
      console.log(`  width ${w}: ${fails.length === 0 ? '0 overflows' : 'OVERFLOW: ' + fails.join(',')}`);
      await ctx.close();
    }

    // 4. Throttled Slow 3G CLS check at 375x667 & 1280x800
    console.log(`\n[${TAG}] === 4. THROTTLED SLOW 3G CLS AUDIT ===`);
    for (const vp of [{ w: 375, h: 667, mob: true }, { w: 1280, h: 800, mob: false }]) {
      const clsByRoute = [];
      for (const r of routes) {
        const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.mob, hasTouch: vp.mob });
        const page = await ctx.newPage();
        await page.addInitScript(() => {
          window.__cls = 0;
          new PerformanceObserver(list => {
            for (const e of list.getEntries()) {
              if (!e.hadRecentInput) window.__cls += e.value;
            }
          }).observe({ type: 'layout-shift', buffered: true });
        });
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 400,
          downloadThroughput: (400 * 1024) / 8,
          uploadThroughput: (400 * 1024) / 8,
        });
        await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'load', timeout: 90000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(400);
        const cls = await page.evaluate(() => Number(window.__cls.toFixed(4)));
        clsByRoute.push(`${r.name}=${cls}`);
        await ctx.close();
      }
      console.log(`  ${vp.w}x${vp.h}: ${clsByRoute.join(', ')}`);
    }

    // 5. Logo diff if baseline tag supplied
    if (BASELINE_TAG) {
      console.log(`\n[${TAG}] === 5. LOGO PIXEL DIFF vs ${BASELINE_TAG} ===`);
      for (const [fname, afterPath] of Object.entries(logoFiles)) {
        const beforePath = path.join(SHOTS_ROOT, BASELINE_TAG, fname);
        if (fs.existsSync(beforePath)) {
          const d = await diffPngExact(beforePath, afterPath);
          console.log(`  ${fname}: diffPixels=${d.diffPixels} / ${d.totalPixels || 0}`);
        }
      }
    }
  } finally {
    await browser.close();
    server.kill();
  }
}

main().catch(err => { console.error(err); process.exit(1); });
