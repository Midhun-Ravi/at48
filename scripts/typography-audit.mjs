/**
 * Phase 2 Typography, Mobile Input, Exclusion, Overflow, Font Network & Throttled CLS Audit.
 * Usage: node scripts/typography-audit.mjs
 */
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const PREVIEW_PORT = 4193;
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}`;
const DEMO_QUERY = `v=1&mode=group&party=2&dep=${encodeURIComponent('2026-12-05T08:00')}&ret=${encodeURIComponent('2026-12-06T20:30')}&pace=balanced&budget=6000`;
const GUEST_QUERY = `${DEMO_QUERY}&org=Midhun&guest=1`;

function startPreviewServer() {
  const viteBin = path.resolve(process.cwd(), 'node_modules/vite/bin/vite.js');
  return spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(PREVIEW_PORT), '--strictPort', '--host', '127.0.0.1'],
    { cwd: process.cwd(), stdio: 'ignore' }
  );
}

function waitForServer(url, retries = 40) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const poll = () => {
      const req = http.get(url, res => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) resolve();
        else if (++attempts > retries) reject(new Error(`Server ${res.statusCode}`));
        else setTimeout(poll, 200);
      });
      req.on('error', () => {
        if (++attempts > retries) reject(new Error('Preview server timeout'));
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

async function main() {
  const server = startPreviewServer();
  try {
    await waitForServer(`${BASE_URL}/`);
    const browser = await launchBrowser();

    try {
      // 1. Token scale & first-load font network + Inter symbols/glyph check
      const checkCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const checkPage = await checkCtx.newPage();
      const loadedFonts = [];
      checkPage.on('response', res => {
        const u = res.url();
        if (u.endsWith('.woff2')) {
          loadedFonts.push({
            file: path.basename(u),
            status: res.status(),
            bytes: Number(res.headers()['content-length'] || 0),
          });
        }
      });
      await checkPage.goto(`${BASE_URL}/compare?${DEMO_QUERY}`, { waitUntil: 'networkidle' });
      const fontChecks = await checkPage.evaluate(async () => {
        await document.fonts.ready;
        const probe = cls => {
          const el = document.createElement('span');
          el.className = cls;
          el.textContent = 'Sample';
          document.body.appendChild(el);
          const fs = getComputedStyle(el).fontSize;
          const ff = getComputedStyle(el).fontFamily;
          el.remove();
          return { fs, ff };
        };
        const loadedFaces = Array.from(document.fonts)
          .filter(f => f.status === 'loaded')
          .map(f => ({ family: f.family, weight: f.weight, unicodeRange: f.unicodeRange }));
        return {
          textXs: probe('text-xs'),
          textSm: probe('text-sm'),
          bodyFont: getComputedStyle(document.body).fontFamily,
          loadedFacesCount: loadedFaces.length,
          loadedFaces,
        };
      });
      console.log('\n1. Font & Default Scale Verification:');
      console.log(`   text-xs computed: ${fontChecks.textXs.fs}, text-sm computed: ${fontChecks.textSm.fs}`);
      console.log(`   body font-family: ${fontChecks.bodyFont}`);
      console.log(`   WOFF2 fetched (${loadedFonts.length}): ${JSON.stringify(loadedFonts)}`);
      if (fontChecks.textXs.fs !== '12px' || fontChecks.textSm.fs !== '14px') {
        throw new Error(`Tailwind default scale broken! text-xs=${fontChecks.textXs.fs} text-sm=${fontChecks.textSm.fs}`);
      }
      await checkCtx.close();

      // 2. Throttled Slow 3G CLS check at 375x667 & 1280x800
      const routes = [
        { name: 'home', url: `${BASE_URL}/` },
        { name: 'plan', url: `${BASE_URL}/plan` },
        { name: 'compare', url: `${BASE_URL}/compare?${DEMO_QUERY}` },
        { name: 'schedule', url: `${BASE_URL}/schedule/mysuru?${DEMO_QUERY}` },
        { name: 'review', url: `${BASE_URL}/review/mysuru?${DEMO_QUERY}` },
      ];
      console.log('\n2. Throttled Network (Slow 3G: 400 Kbps down / 400 Kbps up / 400ms RTT) CLS Audit:');
      for (const vp of [{ w: 375, h: 667, mobile: true }, { w: 1280, h: 800, mobile: false }]) {
        for (const r of routes) {
          const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.mobile, hasTouch: vp.mobile });
          const p = await ctx.newPage();
          await p.addInitScript(() => {
            window.__clsTotal = 0;
            new PerformanceObserver(list => {
              for (const entry of list.getEntries()) {
                if (!entry.hadRecentInput) window.__clsTotal += entry.value;
              }
            }).observe({ type: 'layout-shift', buffered: true });
          });
          const cdp = await ctx.newCDPSession(p);
          await cdp.send('Network.enable');
          await cdp.send('Network.emulateNetworkConditions', {
            offline: false,
            downloadThroughput: (400 * 1024) / 8,
            uploadThroughput: (400 * 1024) / 8,
            latency: 400,
          });
          await p.goto(r.url, { waitUntil: 'load', timeout: 60000 });
          await p.evaluate(() => document.fonts.ready);
          await p.waitForTimeout(300);
          const cls = await p.evaluate(() => +window.__clsTotal.toFixed(5));
          console.log(`   ${r.name.padEnd(10)} @ ${String(vp.w).padStart(4)}px: CLS=${cls}`);
          await ctx.close();
        }
      }

      // 3. Mobile Form Control Font Size Audit (375px & 390px)
      console.log('\n3. Mobile Form Control (<input>/<select>/<textarea>) Font-Size Audit:');
      const mobileRoutes = [
        { name: 'plan', url: `${BASE_URL}/plan` },
        { name: 'review-guest', url: `${BASE_URL}/review/mysuru?${GUEST_QUERY}` },
        { name: 'schedule-add-spot', url: `${BASE_URL}/schedule/mysuru?${DEMO_QUERY}`, action: async p => {
          await p.getByRole('button', { name: /Add Place/i }).first().click();
        }},
        { name: 'schedule-edit-modal', url: `${BASE_URL}/schedule/mysuru?${DEMO_QUERY}`, action: async p => {
          await p.locator('button[title="Edit visit timing & duration"]').first().click();
        }},
      ];
      for (const w of [375, 390]) {
        const below16 = [];
        let totalInputs = 0;
        for (const mr of mobileRoutes) {
          const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true });
          const p = await ctx.newPage();
          await p.goto(mr.url, { waitUntil: 'networkidle' });
          if (mr.action) { await mr.action(p); await p.waitForTimeout(150); }
          const items = await p.evaluate(() =>
            Array.from(document.querySelectorAll('input, select, textarea')).map(el => ({
              tag: el.tagName.toLowerCase(),
              type: el.getAttribute('type') || '',
              label: el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.id || 'unnamed',
              fontSize: parseFloat(getComputedStyle(el).fontSize),
            }))
          );
          totalInputs += items.length;
          for (const it of items) {
            if (it.fontSize < 16) below16.push({ route: mr.name, ...it });
          }
          await ctx.close();
        }
        console.log(`   @ ${w}px: checked ${totalInputs} controls, below 16px: ${below16.length}`, below16.length ? JSON.stringify(below16) : '');
      }

      // 4. Horizontal Overflow & <12px Audit (with exclusion counts) across 320, 360, 375, 390, 412, 1280
      console.log('\n4. Overflow & Sub-12px Exclusions Audit:');
      for (const w of [320, 360, 375, 390, 412, 1280]) {
        const h = w === 360 ? 800 : w === 412 ? 915 : w === 390 ? 844 : w < 768 ? 667 : 800;
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: w < 768 });
        const p = await ctx.newPage();
        for (const r of routes) {
          await p.goto(r.url, { waitUntil: 'networkidle' });
          const audit = await p.evaluate(() => {
            const overflowX = document.documentElement.scrollWidth - window.innerWidth;
            const excl = { srOnly: 0, svg: 0, leaflet: 0, zeroSizeOrHidden: 0 };
            let sub12Visible = 0;
            for (const el of document.querySelectorAll('*')) {
              const hasDirectText = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent?.trim());
              if (!hasDirectText) continue;
              const cs = getComputedStyle(el);
              if (parseFloat(cs.fontSize) >= 12) continue;
              if (el.closest('svg') || el.tagName.toLowerCase() === 'svg') { excl.svg++; continue; }
              if (el.closest('.leaflet-container')) { excl.leaflet++; continue; }
              if (el.classList.contains('sr-only')) { excl.srOnly++; continue; }
              const rect = el.getBoundingClientRect();
              if (cs.display === 'none' || cs.visibility === 'hidden' || rect.width === 0 || rect.height === 0) {
                excl.zeroSizeOrHidden++;
                continue;
              }
              sub12Visible++;
            }
            return { overflowX, sub12Visible, excl };
          });
          console.log(`   ${r.name.padEnd(10)} @ ${String(w).padStart(4)}px: overflowX=${audit.overflowX}px, sub12TextNodes=${audit.sub12Visible}, exclusions=${JSON.stringify(audit.excl)}`);
        }
        if (w < 768) {
          await p.goto(`${BASE_URL}/plan`, { waitUntil: 'networkidle' });
          await p.locator('input[placeholder*="Kumar"]').first().click();
          const orgOv = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          await p.locator('button[aria-label*="Next month" i], button:has-text("→")').first().click();
          const monOv = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          await p.locator('button', { hasText: '12' }).first().click();
          const calOv = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          console.log(`   plan states @ ${w}px: focusedOverflow=${orgOv}px, monthOverflow=${monOv}px, calOverflow=${calOv}px`);
        }
        await ctx.close();
      }

      // 5. Button Cascade Sanity Check (BottomNav Explore, stop Edit, Plan CTA)
      console.log('\n5. Button Font Cascade Check (390x844):');
      const btnCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const btnPage = await btnCtx.newPage();
      await btnPage.goto(`${BASE_URL}/plan`, { waitUntil: 'networkidle' });
      const exploreBtn = await btnPage.locator('nav button:has-text("Explore")').first().evaluate(el => {
        const cs = getComputedStyle(el);
        return { fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontFamily: cs.fontFamily.split(',')[0].trim() };
      });
      const ctaBtn = await btnPage.locator('button:has-text("Run Reality Check")').first().evaluate(el => {
        const cs = getComputedStyle(el);
        return { fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontFamily: cs.fontFamily.split(',')[0].trim() };
      });
      await btnPage.goto(`${BASE_URL}/schedule/mysuru?${DEMO_QUERY}`, { waitUntil: 'networkidle' });
      const editBtn = await btnPage.locator('button[title="Edit visit timing & duration"]').first().evaluate(el => {
        const cs = getComputedStyle(el);
        return { fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontFamily: cs.fontFamily.split(',')[0].trim() };
      });
      console.log(`   bottomnav-explore: ${JSON.stringify(exploreBtn)}`);
      console.log(`   stop-edit:         ${JSON.stringify(editBtn)}`);
      console.log(`   plan-cta:          ${JSON.stringify(ctaBtn)}`);
      await btnCtx.close();
    } finally {
      await browser.close();
    }
  } finally {
    server.kill('SIGTERM');
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
