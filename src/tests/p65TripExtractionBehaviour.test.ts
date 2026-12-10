import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../components/TripMap', () => ({ default: () => null }));

import ScheduleScreen from '../screens/ScheduleScreen';
import type { UserConstraints } from '../types';
import tripGoldens from './fixtures/p65-trip-goldens.json';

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

function renderScheduleAt(entryPath: string): string {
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

function toVisibleText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

describe('P6-5a / P6-6a Trip Workspace Extraction Characterisation & Goldens', () => {
  it('renders baseline Mysuru Day 1 schedule matching the recorded Playwright golden flow', () => {
    const html = renderScheduleAt(tripGoldens.defaultPath);
    const text = toVisibleText(html);
    const baseline = tripGoldens.flows.baseline;

    expect(text).toContain(baseline.h1);
    expect(text).toContain(baseline.marginText);
    for (const tabLabel of baseline.dayTabs) {
      expect(text).toContain(tabLabel);
    }

    // Core baseline Day 1 entries & exact 12-hour lowercase times
    expect(text).toContain('8:00–11:54 am · Drive to Mysuru (incl. 39m planning buffer)');
    expect(text).toContain('11:54 am–2:15 pm · Check-in window (est. wait, meal & check-in)');
    expect(text).toContain('Local drive to Mysore Palace · about 30 min');
    expect(text).toContain('Mysore Palace');
    expect(text).toContain('2:45–5:15 pm');
    expect(text).toContain('Devaraja Market Walk');
    expect(text).toContain('5:45–6:45 pm');
    expect(text).toContain('Evening free time');
    expect(text).toContain('6:45–9:00 pm');
    expect(text).toContain('2h 15m available');
    expect(text).toContain('9:00–9:45 pm · Dinner (estimated)');
    expect(text).toContain('10:00 pm–7:00 am · Overnight rest');
  });

  it('renders guest=1 share URL read-only with custom stop matching guestView golden', () => {
    const html = renderScheduleAt(tripGoldens.guestUrl);
    const text = toVisibleText(html);
    const guest = tripGoldens.flows.guestView;

    expect(guest.isGuestReadOnlyDisabled).toBe(true);
    expect(text).toContain('Shared trip preview');
    expect(text).toContain('Edit My Own Copy');
    expect(html).toMatch(/<fieldset[^>]*\sdisabled=""/);
    expect(text).toContain('Day 1 (3 stops)');
    expect(text).toContain('Heritage Silk House');
    expect(text).toContain('6:45–7:30 pm');
  });

  it('locks recorded Playwright golden flow invariants across all 10 Trip interactions with zero 24-hour times or AM/PM/IST', () => {
    const { flows } = tripGoldens;

    for (const [name, flow] of Object.entries(flows)) {
      const text = [
        flow.h1,
        flow.marginText,
        flow.undoNotice ?? '',
        ...flow.dayTabs,
        ...flow.day1Cards,
        ...('day2Cards' in flow && Array.isArray(flow.day2Cards) ? flow.day2Cards : []),
      ].join('\n');
      expect(text, `flow ${name} must not contain AM/PM/IST`).not.toMatch(/\b(?:AM|PM|IST)\b/);
      expect(text, `flow ${name} must not contain 24h times`).not.toMatch(/(?:^|[^\d])(?:1[3-9]|2[0-3]):\d{2}\b|\b0\d:\d{2}\b/);
    }

    // Skip + Undo round-trip restores exact baseline cards & share URL
    expect(flows.skipActivity.dayTabs).toEqual(['Day 1 (1 stop)', 'Day 2 (0 stops)']);
    expect(flows.skipActivity.day1Cards.some(c => c.includes('Devaraja Market Walk'))).toBe(false);
    expect(flows.skipActivity.shareUrl).toContain('skip=mysuru-market');
    expect(flows.undoSkip.undoNotice).toBe('Action undone. Schedule restored to previous state.');
    expect(flows.undoSkip.day1Cards).toEqual(flows.baseline.day1Cards);
    expect(flows.undoSkip.shareUrl).toBe(flows.baseline.shareUrl);

    // Move activity moves Devaraja Market Walk from Day 1 to Day 2
    expect(flows.moveActivity.dayTabs).toEqual(['Day 1 (1 stop)', 'Day 2 (1 stop)']);
    expect(flows.moveActivity.day2Cards.some(c => c.includes('Devaraja Market Walk'))).toBe(true);
    expect(flows.moveActivity.shareUrl).toContain('days=mysuru-market%3A2');

    // Use This Time & Add Custom Spot each schedule into Day 1 and encode URL params
    expect(flows.useThisTime.day1Cards.some(c => c.includes('Gourmet Silk Tea') && c.includes('7:00–7:45 pm'))).toBe(true);
    expect(flows.useThisTime.shareUrl).toContain('ca=1%7EGourmet%2520Silk%2520Tea%7E45%7E0%7E2026-12-12T18%3A45');
    expect(flows.addCustomSpot.day1Cards.some(c => c.includes('Karanji Lake Walk') && c.includes('6:45–7:30 pm'))).toBe(true);
    expect(flows.addCustomSpot.shareUrl).toContain('ca=1%7EKaranji%2520Lake%2520Walk%7E45%7E0');

    // Pitstop toggle splits leg 1/2 & switches check-in copy without double meal allowance
    expect(flows.pitstopToggle.day1Cards.some(c => c.includes('Maddur Tiffanys'))).toBe(true);
    expect(flows.pitstopToggle.day1Cards.some(c => c.includes('Check-in window (meal taken at pitstop)'))).toBe(true);
    expect(flows.pitstopToggle.shareUrl).toContain('stops=maddur-tiffanys');

    // Drive +/-15 updates outbound buffer & arrival cleanly
    expect(flows.driveAdjustPlus15.day1Cards[0]).toContain('42m planning buffer');
    expect(flows.driveAdjustPlus15.day1Cards[0]).toContain('8:00 am–12:12 pm');
    expect(flows.driveAdjustMinus15.day1Cards[0]).toContain('36m planning buffer');
    expect(flows.driveAdjustMinus15.day1Cards[0]).toContain('8:00–11:36 am');
  });

  it('keeps Ooty Bandipur night curfew constraint visible in rendered Trip workspace', () => {
    const html = renderScheduleAt(
      '/schedule/ooty?v=1&mode=group&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000'
    );

    expect(html).toContain('Bandipur');
    expect(html).toContain('Ooty');
    expect(html).toContain('9:00 pm');
  });
});
