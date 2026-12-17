import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import CompareScreen from '../screens/CompareScreen';
import ReviewScreen from '../screens/ReviewScreen';
import type { UserConstraints } from '../types';

function makeConstraints(
  depDateTime: string,
  retDateTime: string,
  disabledActivityIds: string[] = []
): UserConstraints {
  return {
    departureDateTime: depDateTime,
    returnDeadlineDateTime: retDateTime,
    pace: 'balanced',
    perPersonBudgetINR: 6000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds,
  };
}

function renderCompare(days: 1 | 2 | 3 | 4): string {
  const endDates: Record<1 | 2 | 3 | 4, string> = {
    1: '2026-12-12',
    2: '2026-12-13',
    3: '2026-12-14',
    4: '2026-12-15',
  };
  const inputs = makeConstraints('2026-12-12T08:00', `${endDates[days]}T20:30`);
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ['/compare?select=ooty'] },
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

function extractOotyCompareArticle(html: string): string {
  const articles = html.match(/<article[\s\S]*?<\/article>/g) ?? [];
  const ooty = articles.find(a => a.includes('>Ooty<'));
  if (!ooty) throw new Error('Ooty <article> not found in CompareScreen markup');
  return ooty;
}

function renderReview(destId: string, query: string): string {
  const inputs = makeConstraints('2026-12-12T08:00', '2026-12-13T20:30');
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/review/${destId}?${query}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/review/:id',
          element: createElement(ReviewScreen, {
            inputs,
            setInputs: () => {},
          }),
        })
      )
    )
  );
}

describe('Ooty compare range dedupe & review attraction count polish', () => {
  it('Guard 1 (/compare): omits duplicate standalone range label on Ooty 2-day and 3-day cards while keeping it on 1-day and 4-day', () => {
    for (const days of [2, 3] as const) {
      const card = extractOotyCompareArticle(renderCompare(days));
      expect(card).toContain('7h 45m each way, up to 9h on busy days');
      expect(card).not.toContain('about 7h 45m, up to 9h on busy days');
    }

    for (const days of [1, 4] as const) {
      const card = extractOotyCompareArticle(renderCompare(days));
      expect(card).toContain('about 7h 45m, up to 9h on busy days');
    }
  });

  it('Guard 2 (/review/ooty): Route and planned places count matches scheduled Planned stops (1 attraction) when Doddabetta is omitted', () => {
    const html = renderReview(
      'ooty',
      'v=1&mode=group&party=2&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000'
    );
    expect(html).toContain('Government Botanical Garden');
    expect(html).toContain('1 attraction, 0 highway pitstops, and custom stops');
    expect(html).toContain("Doesn&#x27;t fit this plan");
    expect(html).not.toContain('2 attractions, 0 highway pitstops, and custom stops');
  });

  it('Guard 3 (/review/mysuru): keeps 2 attractions on default 2-day, drops to 1 attraction when Devaraja Market Walk is skipped', () => {
    const defaultHtml = renderReview(
      'mysuru',
      'v=1&mode=group&party=2&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000'
    );
    expect(defaultHtml).toContain('2 attractions, 0 highway pitstops, and custom stops');

    const skippedHtml = renderReview(
      'mysuru',
      'v=1&mode=group&party=2&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000&skip=mysuru-market'
    );
    expect(skippedHtml).toContain('1 attraction, 0 highway pitstops, and custom stops');
    expect(skippedHtml).not.toContain('2 attractions, 0 highway pitstops, and custom stops');
  });
});
