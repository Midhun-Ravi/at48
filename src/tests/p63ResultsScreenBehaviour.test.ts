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
      'Nothing fits comfortably in this window. Sorted by free time at the destination, then earliest home.'
    );
  });

  it('sorts mixed tiers by TIER_ORDER primary key then destinationSlackMinutes descending (no earliest-home key)', () => {
    // Tight-top 1-day window has mixed recommendation tiers (TIGHT and NOT_RECOMMENDED) and non-Comfortable #1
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

    // Check a 2-day compressed window (Sat 3:00 pm -> Sun 4:00 pm) where VIABLE + TIGHT/NOT_RECOMMENDED mix:
    // TIER_ORDER still ranks before homeArrivalTime ("earliest home") and before slack across distinct tiers.
    const twoDayMixed = getDestinationRecommendations({
      ...COMFORTABLE_CONSTRAINTS,
      departureDateTime: '2026-12-12T15:00',
      returnDeadlineDateTime: '2026-12-13T16:00',
    }).filter(r => r.isVerified && r.destination && r.feasibility);
    expect(new Set(twoDayMixed.map(r => r.tier)).size).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < twoDayMixed.length; i++) {
      expect(TIER_RANK[twoDayMixed[i].tier]).toBeGreaterThanOrEqual(TIER_RANK[twoDayMixed[i - 1].tier]);
    }
  });
});
