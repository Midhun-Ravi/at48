import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';

import ReviewScreen, { formatTimeRange12h, plural } from '../screens/ReviewScreen';
import { evaluateFeasibility } from '../engine/scheduler';
import { getDestination } from '../data/destinations';
import { getCompatiblePitstops } from '../data/pitstops';
import { buildTripSummaryText } from '../utils/formatters';
import { buildShareableParams, buildWhatsAppRSVPMessage } from '../utils/tripShare';
import type { UserConstraints } from '../types';

const BASE_CONSTRAINTS: UserConstraints = {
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

function renderReview(initialEntry: string, inputs: UserConstraints = BASE_CONSTRAINTS) {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [initialEntry] },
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

describe('P6-4 Share Screen (/review/:id) Behaviour', () => {
  it('renders organizer Share view with approved copy, 12h times, 3 facts, engine transfer note, and sticky actions', () => {
    const html = renderReview(
      '/review/mysuru?v=1&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&party=2&budget=6000&pace=balanced'
    );
    const plain = html.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const preMatch = html.match(/<pre\b[^>]*>([\s\S]*?)<\/pre>/i);
    expect(preMatch?.[1]).toBeTruthy();
    const preText = preMatch![1];
    const uiPlain = html
      .replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, ' ')
      .replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ');

    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(plain).toContain('← Back to trip');
    expect(plain).not.toContain('Step 4 of 4');
    expect(html).not.toContain('viewBox="0 0 1200 240"');

    // Three Primary Facts (UI uses lowercase unpadded 12-hour format)
    expect(plain).toContain('Home by');
    expect(plain).toContain('Spare time');
    expect(plain).toContain('Per person');
    expect(uiPlain).toContain('6:30 pm');
    expect(uiPlain).toContain('8:00 am');
    expect(uiPlain).toContain('2:45–5:15 pm');
    expect(uiPlain).not.toMatch(/\b\d{1,2}:\d{2}\s*(?:AM|PM)\b/);
    expect(uiPlain).not.toMatch(/\b(?:1[3-9]|2[0-3]):\d{2}\b/);

    // Plain-text summary <pre> explicitly uses uppercase zero-padded 12-hour format (shared WhatsApp formatter)
    expect(preText).toContain('08:00 AM');
    expect(preText).toContain('08:30 PM');
    expect(preText).toContain('06:30 PM');
    expect(preText).toContain('02:45 PM - 05:15 PM');

    // Planned stops & engine-computed local drive transfer cue
    expect(plain).toContain('Planned stops');
    expect(plain).toContain('Mysore Palace');
    expect(plain).toContain('Devaraja Market Walk');
    expect(plain).toContain('Local drive · about 30 min');

    // Organizer controls & sticky actions
    expect(plain).toContain('Your name (shown on the invite)');
    expect(plain).toContain('Save to this device');
    expect(plain).toContain('Copy link');
    expect(plain).toContain('WhatsApp invite');

    // Sentence-case accordions collapsed by default
    expect(plain).toContain('Vehicles and cost sharing');
    expect(plain).toContain('Day-by-day itinerary');
    expect(plain).toContain('Route and planned places');
    expect(plain).toContain('Plain-text summary');
    expect(plain).toContain('Copy full text');
    expect(plain).toContain('Open in Maps ↗');
    expect(plain).toContain('Saved on this device only:');
    expect(html).not.toMatch(/<details\b[^>]*\bopen(?:\s*=|\s|>)/);
  });

  it('pluralises Share screen counts cleanly for 1 vs many ("1 room", "1 segment", "1 traveler", "1 day")', () => {
    expect(plural(1, 'room')).toBe('1 room');
    expect(plural(2, 'room')).toBe('2 rooms');
    expect(plural(1, 'segment')).toBe('1 segment');
    expect(plural(5, 'segment')).toBe('5 segments');
    expect(plural(1, 'traveler')).toBe('1 traveler');
    expect(plural(2, 'traveler')).toBe('2 travelers');
    expect(plural(1, 'day')).toBe('1 day');
    expect(plural(2, 'day')).toBe('2 days');

    // Solo same-day trip with 1 compatible pitstop -> renders 1 traveler, 1 room, 1 day, 1 highway pitstop
    const nandiStop = getCompatiblePitstops('nandi-hills')[0];
    expect(nandiStop).toBeDefined();
    const soloParams = buildShareableParams('nandi-hills', {
      ...BASE_CONSTRAINTS,
      departureDateTime: '2026-12-12T06:00',
      returnDeadlineDateTime: '2026-12-12T15:00',
      partySize: 1,
      planningMode: 'solo',
      selectedPitstopIds: [nandiStop.id],
    }).toString();
    const html = renderReview(`/review/nandi-hills?${soloParams}`);
    const plain = html.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    expect(plain).toContain('1 traveler');
    expect(plain).toContain('1 room');
    expect(plain).toContain('1 day');
    expect(plain).toContain('1 highway pitstop');
    expect(plain).toContain('Est. stop time:');
    expect(plain).not.toMatch(/\b1\s+(?:rooms|segments|travelers|days|vehicles|highway pitstops)\b/);
  });

  it('renders Problems to fix box directing return-time edits to Plan (not Trip)', () => {
    const blockedParams = buildShareableParams('ooty', {
      ...BASE_CONSTRAINTS,
      departureDateTime: '2026-12-12T18:00',
      returnDeadlineDateTime: '2026-12-13T12:00',
    }).toString();
    const html = renderReview(`/review/ooty?${blockedParams}`);
    const plain = html.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    expect(plain).toContain('This trip needs adjusting');
    expect(plain).toContain('Problems to fix');
    expect(plain).toContain('Past your return time:');
    expect(plain).toContain('trim or move stops, or adjust your return time on Plan');
  });

  it('keeps both meridiems on noon-crossing ranges (11:30 am–1:00 pm) and deduplicates matching meridiems', () => {
    expect(formatTimeRange12h('2026-12-12T11:30', '2026-12-12T13:00')).toBe('11:30 am–1:00 pm');
    expect(formatTimeRange12h('2026-12-12T08:00', '2026-12-12T11:54')).toBe('8:00–11:54 am');
    expect(formatTimeRange12h('2026-12-12T14:45', '2026-12-12T17:15')).toBe('2:45–5:15 pm');

    // Midnight boundary edge: 12:15 am–12:45 pm crosses meridiem too
    expect(formatTimeRange12h('2026-12-12T00:15', '2026-12-12T12:45')).toBe('12:15 am–12:45 pm');
  });

  it('pins time formats for Plain-text summary (uppercase zero-padded 12h) and WhatsApp RSVP (date range only)', () => {
    const dest = getDestination('mysuru')!;
    const result = evaluateFeasibility(dest, BASE_CONSTRAINTS);
    const summary = buildTripSummaryText({
      destination: dest,
      inputs: { ...BASE_CONSTRAINTS, organizerName: 'Ananya' },
      result,
      originUrl: 'https://at48.vercel.app',
    });

    expect(summary).toContain('Departure: Sat, 12 Dec, 08:00 AM');
    expect(summary).toContain('Return Deadline: Sun, 13 Dec, 08:30 PM');
    expect(summary).toContain('Expected Home: Sun, 13 Dec, 06:30 PM');
    expect(summary).toContain('02:45 PM - 05:15 PM: Mysore Palace');

    const rsvp = buildWhatsAppRSVPMessage({
      organizerName: 'Ananya',
      guestName: 'Rohan',
      destinationName: dest.name,
      departureDateTime: BASE_CONSTRAINTS.departureDateTime,
      returnDeadlineDateTime: BASE_CONSTRAINTS.returnDeadlineDateTime,
      tripUrl: 'https://at48.vercel.app/review/mysuru',
    });

    expect(rsvp).toContain('(Sat, 12 Dec - Sun, 13 Dec)');
    expect(rsvp).not.toMatch(/\b\d{1,2}:\d{2}\b/);
  });

  it('derives Local drive duration dynamically from engine timeline transfer and omits it when absent', () => {
    const dest = getDestination('mysuru')!;
    const transferEntry = evaluateFeasibility(dest, BASE_CONSTRAINTS).timeline.filter(
      t => t.category === 'TRANSFER'
    );
    expect(transferEntry.length).toBeGreaterThan(0);

    // Custom transfer allowance (45 min) -> must render "Local drive · about 45 min", never hardcoded 30
    const customParams = buildShareableParams('mysuru', {
      ...BASE_CONSTRAINTS,
      transferAdjustments: { 'mysuru-market': 45 },
    }).toString();
    const customHtml = renderReview(`/review/mysuru?${customParams}`);
    const customPlain = customHtml.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(customPlain).toContain('Local drive · about 45 min');
    expect(customPlain).not.toContain('Local drive · about 30 min');

    // Disable optional stop (Devaraja Market Walk) -> only 1 stop, no inter-stop transfer -> omit note
    const singleStopParams = buildShareableParams('mysuru', {
      ...BASE_CONSTRAINTS,
      disabledActivityIds: ['mysuru-market'],
    }).toString();
    const singleStopHtml = renderReview(`/review/mysuru?${singleStopParams}`);
    const singlePlain = singleStopHtml.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(singlePlain).not.toContain('Local drive · about');
  });

  it('renders guest=1 read-only view with Make my own copy, RSVP input, disclaimer, and Send RSVP via WhatsApp', () => {
    const html = renderReview(
      '/review/mysuru?v=1&guest=1&org=Ananya&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&party=2&budget=6000&pace=balanced'
    );
    const plain = html.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    expect(plain).toContain('Ananya');
    expect(plain).toContain('Make my own copy');
    expect(plain).toContain('Your name to RSVP');
    expect(plain).toContain('Send RSVP via WhatsApp');
    expect(plain).toContain('Copy link');
    expect(plain).toContain('Opening WhatsApp does not confirm delivery automatically');
    expect(plain).not.toContain('RSVP sent');
    expect(plain).not.toContain('Save to this device');
  });
});
