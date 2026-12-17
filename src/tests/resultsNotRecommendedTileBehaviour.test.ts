import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import CompareScreen from '../screens/CompareScreen';
import { getDestinationRecommendations } from '../engine/recommendations';
import { formatInlineTimes12h } from '../utils/formatters';
import type { UserConstraints } from '../types';

function makeInputs(overrides?: Partial<UserConstraints>): UserConstraints {
  return {
    departureDateTime: '2026-12-12T08:00',
    returnDeadlineDateTime: '2026-12-13T20:30',
    partySize: 2,
    perPersonBudgetINR: 6000,
    pace: 'balanced',
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
    selectedPitstopIds: [],
    organizerName: '',
    planningMode: 'group',
    destinationAdjustments: {},
    ...overrides,
  };
}

function renderCompare(inputs: UserConstraints, query: string): string {
  const noop = (() => undefined) as React.Dispatch<React.SetStateAction<UserConstraints>>;
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [`/compare${query}`] },
      React.createElement(
        Routes,
        null,
        React.createElement(Route, {
          path: '/compare',
          element: React.createElement(CompareScreen, { inputs, setInputs: noop }),
        })
      )
    )
  );
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function extractPickerButtons(html: string): Array<{ destId: string; attrs: string; innerHtml: string }> {
  return [
    ...html.matchAll(/<button\b([^>]*data-dest-picker="([^"]+)"[^>]*)>([\s\S]*?)<\/button>/g),
  ].map(m => ({
    attrs: m[1],
    destId: m[2],
    innerHtml: m[3],
  }));
}

describe('R3b Dimmed Not Recommended Picker Tiles Behaviour', () => {
  it('shows the muted surface and non-empty engine reason line only on Not Recommended tiles, while Comfortable and Tight tiles keep no reason line', () => {
    const tightInputs = makeInputs({
      departureDateTime: '2026-12-12T08:00',
      returnDeadlineDateTime: '2026-12-12T20:30',
    });
    const recs = getDestinationRecommendations(tightInputs).filter(r => r.isVerified && r.feasibility);
    const query = '?dep=2026-12-12T08%3A00&ret=2026-12-12T20%3A30&party=2&pace=balanced&budget=6000';
    const html = renderCompare(tightInputs, query);
    const buttons = extractPickerButtons(html);

    expect(buttons).toHaveLength(4);

    const ootyRec = recs.find(r => r.id === 'ooty')!;
    const notRecommendedCount = recs.filter(r => r.feasibility!.rating === 'Not Recommended').length;
    expect(ootyRec.feasibility!.rating).toBe('Not Recommended');
    expect(recs.some(r => r.feasibility!.rating === 'Tight')).toBe(true);
    expect(html.match(/data-picker-reason/g) ?? []).toHaveLength(notRecommendedCount);

    for (const rec of recs) {
      const btn = buttons.find(b => b.destId === rec.id)!;
      expect(btn).toBeDefined();
      expect(btn.attrs).toMatch(/aria-pressed="(?:true|false)"/);

      const reasonMatch = btn.innerHtml.match(/data-picker-reason[^>]*>([^<]+)<\/span>/);
      const rating = rec.feasibility!.rating;

      if (rating === 'Not Recommended') {
        expect(btn.attrs).toContain('bg-surface-peach');
        expect(btn.attrs).not.toContain('bg-white');
        expect(btn.attrs).not.toMatch(/\bopacity-/);
        expect(btn.innerHtml).toContain('Not Recommended');
        expect(reasonMatch).not.toBeNull();

        const expectedEngineReason = formatInlineTimes12h(
          rec.feasibility!.violations.find(v => v.severity === 'BLOCKER')?.message ??
            rec.feasibility!.ratingExplanation
        );
        const actualReason = decodeHtmlEntities(reasonMatch![1]).trim();
        expect(expectedEngineReason.trim().length).toBeGreaterThan(0);
        expect(actualReason).not.toBe('Not Recommended');
        expect(actualReason).not.toBe(rating);
        expect(actualReason).toBe(expectedEngineReason);
      } else {
        expect(btn.attrs).toContain('bg-white');
        expect(reasonMatch).toBeNull();
        expect(btn.innerHtml).not.toContain('data-picker-reason');
      }
    }
  });

  it('shows zero reason lines and white tile surfaces when all four destinations are Comfortable', () => {
    const comfortableInputs = makeInputs();
    const recs = getDestinationRecommendations(comfortableInputs).filter(r => r.isVerified && r.feasibility);
    expect(recs.every(r => r.feasibility!.rating === 'Comfortable')).toBe(true);

    const html = renderCompare(
      comfortableInputs,
      '?dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&party=2&pace=balanced&budget=6000'
    );
    const buttons = extractPickerButtons(html);
    expect(buttons).toHaveLength(4);
    for (const btn of buttons) {
      expect(btn.attrs).toContain('bg-white');
      expect(btn.innerHtml).not.toContain('data-picker-reason');
    }
  });

  it('keeps a Not Recommended tile selectable with aria-pressed="true" and preserves its reason line when selected', () => {
    const tightInputs = makeInputs({
      departureDateTime: '2026-12-12T08:00',
      returnDeadlineDateTime: '2026-12-12T20:30',
    });
    const html = renderCompare(
      tightInputs,
      '?select=ooty&dep=2026-12-12T08%3A00&ret=2026-12-12T20%3A30&party=2&pace=balanced&budget=6000'
    );
    const buttons = extractPickerButtons(html);
    const ootyBtn = buttons.find(b => b.destId === 'ooty')!;
    expect(ootyBtn.attrs).toContain('aria-pressed="true"');
    expect(ootyBtn.attrs).toContain('bg-surface-peach');
    expect(ootyBtn.innerHtml).toContain('data-picker-reason');
    expect(html).toContain('aria-label="Plan this trip to Ooty"');
  });
});
