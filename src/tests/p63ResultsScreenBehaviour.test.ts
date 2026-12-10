import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';

import CompareScreen from '../screens/CompareScreen';
import { getDestinationRecommendations } from '../engine/recommendations';
import { formatTime12h, formatReadableDateTime12h } from '../utils/formatters';
import type { UserConstraints } from '../types';

const COMFORTABLE_CONSTRAINTS: UserConstraints = {
  departureDateTime: '2026-12-12T08:00',
  returnDeadlineDateTime: '2026-12-13T20:30',
  pace: 'balanced',
  perPersonBudgetINR: 6000,
  partySize: 2,
  drivingAdjustmentMinutes: 0,
  simulateDelayMinutes: 0,
  disabledActivityIds: [],
  selectedPitstopIds: [],
  organizerName: '',
  planningMode: 'group',
  destinationAdjustments: {},
};

const TIGHT_ONLY_CONSTRAINTS: UserConstraints = {
  ...COMFORTABLE_CONSTRAINTS,
  departureDateTime: '2026-12-12T10:00',
  returnDeadlineDateTime: '2026-12-12T17:30',
};

function renderCompare(inputs: UserConstraints, search = '') {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/compare${search}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/compare',
          element: createElement(CompareScreen, {
            inputs,
            setInputs: () => {},
          }),
        })
      )
    )
  );
}

describe('P6-3 Results Screen (/compare) Behaviour', () => {
  it('formats all 12-hour times consistently without leading zero ("8:00 am", "8:30 pm")', () => {
    expect(formatTime12h('08:00')).toBe('8:00 am');
    expect(formatTime12h('20:30')).toBe('8:30 pm');
    expect(formatTime12h('2026-12-12T12:00')).toBe('12:00 pm');
    expect(formatTime12h('2026-12-12T00:05')).toBe('12:05 am');
    expect(formatReadableDateTime12h('2026-12-12T08:00')).toBe('Sat, 12 Dec, 8:00 am');
    expect(formatReadableDateTime12h('2026-12-13T20:30')).toBe('Sun, 13 Dec, 8:30 pm');
  });

  it('renders single h1 "Where to go", back link "← Edit plan", no ProgressBar/ScenicBackground, and 12h times', () => {
    const html = renderCompare(COMFORTABLE_CONSTRAINTS);
    const plain = html.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(plain).toContain('Where to go');
    expect(plain).toContain('← Edit plan');
    expect(plain).toContain('8:00 am');
    expect(plain).toContain('8:30 pm');
    expect(plain).toContain('Spare time');
    expect(plain).not.toContain('Return Margin');
    expect(plain).not.toMatch(/\b(?:0?8:00\s*AM|0?8:30\s*PM|20:30)\b/);

    expect(plain).not.toContain('Step 2 of 4');
    expect(plain).not.toContain('Step 2 · Destination Chooser');
    expect(html).not.toContain('viewBox="0 0 1200 240"');
  });

  it('renders one Link per card with aria-label "Plan this trip to {destination}" and "Why this result?" outside the link', () => {
    const html = renderCompare(COMFORTABLE_CONSTRAINTS);

    const recs = getDestinationRecommendations(COMFORTABLE_CONSTRAINTS).filter(
      r => r.isVerified && r.destination && r.feasibility
    );
    expect(recs).toHaveLength(4);

    // Every destination card must render exactly one <a ... aria-label="Plan this trip to {name}"> with visible "Plan this trip →"
    const cardLinks = [...html.matchAll(/<a\b[^>]*aria-label="Plan this trip to ([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
    expect(cardLinks).toHaveLength(4);

    for (const r of recs) {
      const match = cardLinks.find(m => m[1] === r.destination!.name);
      expect(match, `Missing card link for ${r.destination!.name}`).toBeDefined();
      expect(match![2]).toContain('Plan this trip →');
      expect(match![2]).not.toContain('aria-hidden');
      // Interactive <button>s must not be nested inside the <a> element
      expect(match![2]).not.toMatch(/<button\b/i);
    }

    expect(html).not.toContain('Select &amp; Build Itinerary');
    expect(html).not.toContain('Select & Build Itinerary');
    expect(html).not.toContain('Explore This Trip');
    expect((html.match(/Why this result\?/g) || []).length).toBeGreaterThanOrEqual(4);
  });

  it('shows "Best fit" badge + ⓘ rule only when #1 card is Comfortable, and provable facts only when unique', () => {
    const html = renderCompare(COMFORTABLE_CONSTRAINTS);
    const plain = html.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    const recs = getDestinationRecommendations(COMFORTABLE_CONSTRAINTS).filter(
      r => r.isVerified && r.destination && r.feasibility
    );
    expect(recs[0].feasibility!.rating).toBe('Comfortable');

    expect((plain.match(/\bBest fit\b/g) || []).length).toBe(1);
    expect(html).toContain('aria-label="How Best fit works"');

    // Deterministic unique checks across the 4 destinations
    const minDrive = Math.min(...recs.map(r => r.feasibility!.outboundDriveMinutes));
    const shortestCount = recs.filter(r => r.feasibility!.outboundDriveMinutes === minDrive).length;
    if (shortestCount === 1) {
      expect((plain.match(/Shortest drive of the four/g) || []).length).toBe(1);
    } else {
      expect(plain).not.toContain('Shortest drive of the four');
    }

    const maxSlack = Math.max(...recs.map(r => r.feasibility!.destinationSlackMinutes));
    const mostFreeCount = maxSlack > 0
      ? recs.filter(r => r.feasibility!.destinationSlackMinutes === maxSlack).length
      : 0;
    if (mostFreeCount === 1) {
      expect((plain.match(/Most free time/g) || []).length).toBe(1);
    } else {
      expect(plain).not.toContain('Most free time');
    }
  });

  it('hides "Best fit" badge and shows ranking explanation when top card is not Comfortable', () => {
    const recs = getDestinationRecommendations(TIGHT_ONLY_CONSTRAINTS).filter(
      r => r.isVerified && r.destination && r.feasibility
    );
    expect(recs[0].feasibility!.rating).not.toBe('Comfortable');

    const html = renderCompare(TIGHT_ONLY_CONSTRAINTS);
    const plain = html.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    expect(plain).not.toContain('Best fit:');
    expect(html).not.toContain('aria-label="How Best fit works"');
    expect(plain).toContain(
      'Nothing fits comfortably in this window. Ranked by how well each place suits a trip this long, then by free time at the destination.'
    );
  });

  it('renders Results cards in the exact order returned by getDestinationRecommendations', () => {
    for (const inputs of [COMFORTABLE_CONSTRAINTS, TIGHT_ONLY_CONSTRAINTS]) {
      const html = renderCompare(inputs);
      const expectedOrder = getDestinationRecommendations(inputs)
        .filter(r => r.isVerified && r.destination && r.feasibility)
        .map(r => r.destination!.name);
      const renderedHeadings = [...html.matchAll(/<h2\b[^>]*>([^<]+)<\/h2>/g)].map(m => m[1].trim());
      expect(renderedHeadings).toEqual(expectedOrder);
    }
  });

  it('sorts mixed tiers by TIER_ORDER primary key then destinationSlackMinutes descending (no earliest-home key)', () => {
    // Mirrors the TIER_ORDER + destinationSlackMinutes sort keys in src/engine/recommendations.ts.
    const recs = getDestinationRecommendations(TIGHT_ONLY_CONSTRAINTS).filter(
      r => r.isVerified && r.destination && r.feasibility
    );
    expect(recs).toHaveLength(4);
    expect(recs[0].feasibility!.rating).not.toBe('Comfortable');

    const TIER_RANK: Record<string, number> = {
      RECOMMENDED: 1,
      VIABLE: 2,
      TIGHT: 3,
      NOT_RECOMMENDED: 4,
    };

    const distinctTiers = new Set(recs.map(r => r.tier));
    expect(distinctTiers.size).toBeGreaterThanOrEqual(2);

    // Assert actual sort invariant: non-decreasing TIER_RANK, then non-increasing destinationSlackMinutes within same tier
    for (let i = 1; i < recs.length; i++) {
      const prevTier = TIER_RANK[recs[i - 1].tier];
      const currTier = TIER_RANK[recs[i].tier];
      expect(currTier).toBeGreaterThanOrEqual(prevTier);
      if (currTier === prevTier) {
        expect(recs[i - 1].feasibility!.destinationSlackMinutes).toBeGreaterThanOrEqual(
          recs[i].feasibility!.destinationSlackMinutes
        );
      }
    }
  });

  it('documents a known engine quirk: Tight-feasibility VIABLE Coorg outranks downgraded RECOMMENDED-to-TIGHT Mysuru', () => {
    // Documents a known engine quirk in src/engine/recommendations.ts (docs/DESIGN.md):
    // on Sat 10:00 am -> Sun 5:30 pm, Coorg starts in VIABLE and keeps tier='VIABLE' under Tight feasibility,
    // outranking Mysuru (originally RECOMMENDED, downgraded to tier='TIGHT') despite Mysuru having more free time and earlier home arrival.
    const viableVsDowngraded = getDestinationRecommendations({
      ...COMFORTABLE_CONSTRAINTS,
      departureDateTime: '2026-12-12T10:00',
      returnDeadlineDateTime: '2026-12-13T17:30',
    }).filter(r => r.isVerified && r.destination && r.feasibility);
    const coorgIdx = viableVsDowngraded.findIndex(r => r.id === 'coorg-madikeri');
    const mysuruIdx = viableVsDowngraded.findIndex(r => r.id === 'mysuru');
    expect(coorgIdx).toBeGreaterThan(-1);
    expect(mysuruIdx).toBeGreaterThan(coorgIdx);
    expect(viableVsDowngraded[coorgIdx].tier).toBe('VIABLE');
    expect(viableVsDowngraded[coorgIdx].feasibility!.rating).toBe('Tight');
    expect(viableVsDowngraded[mysuruIdx].tier).toBe('TIGHT');
    expect(viableVsDowngraded[mysuruIdx].feasibility!.rating).toBe('Tight');
  });
});
