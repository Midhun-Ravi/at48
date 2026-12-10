import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../components/TripMap', () => ({ default: () => null }));

import ScheduleScreen from '../screens/ScheduleScreen';
import type { UserConstraints } from '../types';

const DEFAULT_CONSTRAINTS: UserConstraints = {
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

function renderTrip(entryPath: string): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [entryPath] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/schedule/:id',
          element: createElement(ScheduleScreen, {
            inputs: DEFAULT_CONSTRAINTS,
            setInputs: () => {},
          }),
        })
      )
    )
  );
}

function toPlainText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

describe('P6-6a Trip Content, Copy & 12-Hour Times Behaviour', () => {
  it('renders single h1 (destination name), ← Results back link, one Review & share CTA, and zero Step 3/ProgressBar/ScenicBackground', () => {
    const html = renderTrip(
      '/schedule/mysuru?v=1&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000'
    );
    const plain = toPlainText(html);

    const h1Matches = [...html.matchAll(/<h1\b[^>]*>([^<]+)<\/h1>/g)].map(m => m[1].trim());
    expect(h1Matches).toEqual(['Mysuru']);
    expect(html).toContain('href="/compare"');
    expect(plain).toContain('← Results');
    expect(plain).not.toContain('Step 3');
    expect(html).not.toContain('aria-label="Step 3 of 4"');
    expect(html).not.toContain('preserveAspectRatio="none"'); // ScenicBackground SVG

    const reviewButtons = [...plain.matchAll(/Review & share →/g)];
    expect(reviewButtons.length).toBe(1);
  });

  it('uses lowercase 12-hour times without IST, quiet check-in/meal/overnight/drive rows, dashed free-time 2h 15m slot, and spare wording', () => {
    const html = renderTrip(
      '/schedule/mysuru?v=1&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000'
    );
    const plain = toPlainText(html);

    expect(plain).toContain('+2h spare');
    expect(plain).toContain('Home ~6:30 pm · Return time 8:30 pm');
    expect(plain).not.toContain('Return Margin');
    expect(plain).not.toContain('margin');

    // Merged check-in & quiet rows
    expect(plain).toContain('8:00–11:54 am · Drive to Mysuru (incl. 39m planning buffer)');
    expect(plain).toContain('11:54 am–2:15 pm · Check-in window (est. wait, meal & check-in)');
    expect(plain).toContain('Local drive to Mysore Palace · about 30 min');
    expect(plain).toContain('2:45–5:15 pm');
    expect(plain).toContain('6:45–9:00 pm');
    expect(plain).toContain('2h 15m available');
    expect(plain).toContain('9:00–9:45 pm · Dinner (estimated)');
    expect(plain).toContain('10:00 pm–7:00 am · Overnight rest');

    // Category pills & old filler dropped; Optional preserved; dashed free-time border preserved
    expect(plain).not.toMatch(/\b(DRIVE|WAIT|CHECK_IN|MEAL|OVERNIGHT STAY|DAYTIME FREE TIME|EVENING LEISURE|STOP #1)\b/);
    expect(plain).not.toContain('Corridor baseline estimate');
    expect(plain).not.toContain('Night Anchor');
    expect(plain).toContain('Optional');
    expect(html).toContain('border-dashed border-border-strong');

    // Zero 24-hour times, uppercase AM/PM, or IST in visible text
    expect(plain).not.toMatch(/\b(?:AM|PM|IST)\b/);
    expect(plain).not.toMatch(/(?:^|[^\d])(?:1[3-9]|2[0-3]):\d{2}\b|\b0\d:\d{2}\b/);
  });

  it('uses plural() on Day 1 stops and shows past-your-return-time copy when overdue', () => {
    const skippedHtml = renderTrip(
      '/schedule/mysuru?v=1&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000&skip=mysuru-market'
    );
    expect(toPlainText(skippedHtml)).toContain('Day 1 (1 stop)');

    const overdueHtml = renderTrip(
      '/schedule/mysuru?v=1&dep=2026-12-12T08%3A00&ret=2026-12-12T15%3A00&pace=balanced&budget=6000'
    );
    const overduePlain = toPlainText(overdueHtml);
    expect(overduePlain).toContain('48m past your return time');
    expect(overduePlain).not.toMatch(/\b(?:AM|PM|IST)\b/);
  });

  it('formats Ooty Bandipur curfew notice in 12-hour lowercase without IST or 24-hour times', () => {
    const ootyHtml = renderTrip(
      '/schedule/ooty?v=1&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000'
    );
    const plain = toPlainText(ootyHtml);
    expect(plain).toContain('Bandipur');
    expect(plain).toContain('9:00 pm');
    expect(plain).toContain('6:00 am');
    expect(plain).not.toMatch(/\b(?:AM|PM|IST)\b/);
    expect(plain).not.toMatch(/(?:^|[^\d])(?:1[3-9]|2[0-3]):\d{2}\b|\b0\d:\d{2}\b/);
  });
});
