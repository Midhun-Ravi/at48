import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { DESTINATIONS } from '../data/destinations';
import { evaluateFeasibility, parseIST } from '../engine/scheduler';
import { evaluateActivityMove, getInsertionSlotsForDay } from '../engine/moveActivity';
import { evaluateTransferAdjustment, evaluateVisitScheduling } from '../engine/timelineEditing';
import { buildShareableParams, parseShareableTrip } from '../utils/tripShare';
import type { UserConstraints } from '../types';
import {
  buildTripSummaryText,
  buildWhatsAppShareUrl,
  format12HourTime,
  formatDuration,
  formatInlineTimes12h,
  formatReadableDate,
  formatReadableDateTime,
  formatReadableDateTime12h,
  formatReadableDateWithYear,
  formatTime12h,
  formatTimeRange12h,
  formatTimelineTime,
  formatTripTimeText,
  plural,
} from '../utils/formatters';

describe('formatDuration', () => {
  it('formats zero minutes', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(0, true)).toBe('+0m');
  });

  it('formats minutes under an hour', () => {
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(45, true)).toBe('+45m');
  });

  it('formats exact hours', () => {
    expect(formatDuration(120)).toBe('2h');
    expect(formatDuration(60, true)).toBe('+1h');
  });

  it('formats hours and minutes combined', () => {
    expect(formatDuration(135)).toBe('2h 15m');
    expect(formatDuration(135, true)).toBe('+2h 15m');
  });

  it('formats negative durations correctly with sign', () => {
    expect(formatDuration(-45)).toBe('-45m');
    expect(formatDuration(-75)).toBe('-1h 15m');
    expect(formatDuration(-120, true)).toBe('-2h');
  });
});

describe('formatReadableDateTime and helpers', () => {
  it('formats IST date-time consistently without browser timezone skew', () => {
    expect(formatReadableDateTime('2026-10-24T08:30')).toBe('Sat, 24 Oct, 08:30 AM');
    expect(formatReadableDateTime('2026-10-25T20:30')).toBe('Sun, 25 Oct, 08:30 PM');
    expect(formatReadableDateTime('2026-10-25T00:00')).toBe('Sun, 25 Oct, 12:00 AM');
    expect(formatReadableDateTime('2026-10-25T12:00')).toBe('Sun, 25 Oct, 12:00 PM');
  });

  it('formats readable date only', () => {
    expect(formatReadableDate('2026-10-24T08:30')).toBe('Sat, 24 Oct');
    expect(formatReadableDate('2026-10-25')).toBe('Sun, 25 Oct');
  });

  it('formats compact display date with year while leaving URL and engine ISO values untouched', () => {
    expect(formatReadableDateWithYear('2026-12-05')).toBe('Sat 5 Dec 2026');
    expect(formatReadableDateWithYear('2026-12-06T20:30')).toBe('Sun 6 Dec 2026');

    const constraints: UserConstraints = {
      departureDateTime: '2026-12-05T08:00',
      returnDeadlineDateTime: '2026-12-06T20:30',
      pace: 'balanced',
      perPersonBudgetINR: 6000,
      partySize: 2,
      drivingAdjustmentMinutes: 0,
      simulateDelayMinutes: 0,
      disabledActivityIds: [],
    };
    const params = buildShareableParams('mysuru', constraints);
    expect(params.get('dep')).toBe('2026-12-05T08:00');
    expect(params.get('ret')).toBe('2026-12-06T20:30');
    const qs = params.toString();
    expect(qs).toContain('dep=2026-12-05T08%3A00');
    expect(qs).toContain('ret=2026-12-06T20%3A30');
    const parsed = parseShareableTrip(qs, 'mysuru');
    expect(parsed.valid).toBe(true);
    if (parsed.valid) {
      expect(parsed.data.inputs.departureDateTime).toBe('2026-12-05T08:00');
      expect(parsed.data.inputs.returnDeadlineDateTime).toBe('2026-12-06T20:30');
    }
    expect(parseIST('2026-12-05T08:00')).toBe(Date.parse('2026-12-05T08:00:00+05:30'));
  });

  it('keeps Tailwind default --text-* and --radius-* scale intact without @theme collisions', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../index.css'), 'utf8');
    expect(css).not.toMatch(/--text-[a-z0-9-]+\s*:/);
    expect(css).not.toMatch(/--radius-[a-z0-9-]+\s*:/);
  });

  it('formats timeline time only', () => {
    expect(formatTimelineTime('2026-10-24T08:30')).toBe('08:30 AM');
    expect(formatTimelineTime('2026-10-24T17:45')).toBe('05:45 PM');
  });
});

describe('buildTripSummaryText and WhatsApp sharing', () => {
  const base: UserConstraints = {
    departureDateTime: '2026-10-24T08:30',
    returnDeadlineDateTime: '2026-10-25T20:30',
    pace: 'balanced',
    perPersonBudgetINR: 6000,
    partySize: 2,
    drivingAdjustmentMinutes: 45,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
  };

  const mysuru = DESTINATIONS.find(d => d.id === 'mysuru')!;

  it('builds comprehensive trip summary using real engine output', () => {
    const result = evaluateFeasibility(mysuru, base);
    const summary = buildTripSummaryText({
      destination: mysuru,
      inputs: base,
      result,
      originUrl: 'https://at48.vercel.app',
    });

    expect(summary).toContain('@48 — The Weekend Reality Checker');
    expect(summary).toContain('Destination:* Mysuru');
    expect(summary).toContain('Departure: Sat, 24 Oct, 08:30 AM');
    expect(summary).toContain('Return Deadline: Sun, 25 Oct, 08:30 PM');
    expect(summary).toContain(`Verdict:* ${result.rating}`);
    expect(summary).toContain(`Usable Destination Free Time: ${formatDuration(result.destinationSlackMinutes)}`);
    expect(summary).toContain(`Return Deadline Margin: ${formatDuration(result.returnDeadlineMarginMinutes, true)}`);
    expect(summary).toContain('Origin drive adjustment: +45m');
    expect(summary).toContain('Itinerary Highlights:');
    expect(summary).toContain('Plan link: https://at48.vercel.app');
  });

  it('reflects simulated delay and optional activity exclusion dynamically', () => {
    const adjustedInputs: UserConstraints = {
      ...base,
      simulateDelayMinutes: 60,
      disabledActivityIds: ['mysuru-market'],
    };
    const result = evaluateFeasibility(mysuru, adjustedInputs);
    const summary = buildTripSummaryText({
      destination: mysuru,
      inputs: adjustedInputs,
      result,
    });

    expect(summary).toContain('Simulating +60m outbound delay');
    expect(summary).toContain('Skipped optional activities: Devaraja Market Walk');
  });

  it('generates a valid WhatsApp URL containing the encoded summary', () => {
    const result = evaluateFeasibility(mysuru, base);
    const summary = buildTripSummaryText({ destination: mysuru, inputs: base, result });
    const waUrl = buildWhatsAppShareUrl(summary);

    expect(waUrl.startsWith('https://api.whatsapp.com/send?text=')).toBe(true);
    expect(waUrl).toContain(encodeURIComponent('Destination:* Mysuru'));
  });
});

describe('unified 12-hour formatters and plural()', () => {
  it('routes formatTime12h, format12HourTime, formatReadableDateTime12h, formatTimeRange12h, and formatInlineTimes12h through one lowercase core', () => {
    for (const [hhmm, expected] of [
      ['00:05', '12:05 am'],
      ['08:00', '8:00 am'],
      ['12:00', '12:00 pm'],
      ['14:45', '2:45 pm'],
      ['20:30', '8:30 pm'],
    ]) {
      expect(formatTime12h(hhmm)).toBe(expected);
      expect(format12HourTime(hhmm)).toBe(expected);
    }

    expect(format12HourTime('invalid')).toBe('invalid');
    expect(formatReadableDateTime12h('2026-12-12T08:00')).toBe('Sat, 12 Dec, 8:00 am');
    expect(formatTimeRange12h('2026-12-12T11:30', '2026-12-12T13:00')).toBe('11:30 am–1:00 pm');
    expect(formatTimeRange12h('2026-12-12T14:45', '2026-12-12T17:15')).toBe('2:45–5:15 pm');
    expect(formatInlineTimes12h('Bandipur closed 21:00–06:00 IST')).toBe('Bandipur closed 9:00 pm–6:00 am IST');
    expect(formatTripTimeText('Conflicts with 10 PM anchor (18:30 IST)')).toBe('Conflicts with 10:00 pm anchor (6:30 pm)');
  });

  it('pluralises 1 vs many nouns', () => {
    expect(plural(1, 'room')).toBe('1 room');
    expect(plural(2, 'room')).toBe('2 rooms');
    expect(plural(0, 'segment')).toBe('0 segments');
  });

  it('strips 24-hour times, uppercase AM/PM, and IST from real engine messages across all four destinations and multiple windows', () => {
    const windows = [
      { dep: '2026-12-12T08:00', ret: '2026-12-13T20:30' }, // standard 2-day
      { dep: '2026-12-12T15:00', ret: '2026-12-13T16:00' }, // late arrival + 10 PM anchor / Bandipur conflicts
      { dep: '2026-12-12T08:00', ret: '2026-12-12T15:00' }, // same-day overdue
      { dep: '2026-12-12T06:00', ret: '2026-12-15T21:00' }, // 4-day
    ];

    const collected: string[] = [];
    for (const dest of DESTINATIONS) {
      for (const w of windows) {
        const constraints: UserConstraints = {
          departureDateTime: w.dep,
          returnDeadlineDateTime: w.ret,
          pace: 'balanced',
          partySize: 2,
          perPersonBudgetINR: 6000,
          drivingAdjustmentMinutes: 0,
          simulateDelayMinutes: 0,
          disabledActivityIds: [],
        };
        const res = evaluateFeasibility(dest, constraints);
        for (const v of res.violations) collected.push(v.message);
        for (const o of res.activityOutcomes) {
          if (o.reason) collected.push(o.reason);
        }

        const slots = getInsertionSlotsForDay(dest, constraints, 1);
        for (const s of slots) collected.push(s.label);

        if (dest.activities[0]) {
          const movePrev = evaluateActivityMove(dest, constraints, dest.activities[0].id, 2, 0);
          collected.push(movePrev.before.homeArrival, movePrev.after.homeArrival);
          if (movePrev.validationError) collected.push(movePrev.validationError);
          collected.push(...movePrev.deltas.newConflicts);

          const transferPrev = evaluateTransferAdjustment(dest.activities[0].id, 60, dest, constraints);
          if (transferPrev.validationError) collected.push(transferPrev.validationError);

          const visitPrev = evaluateVisitScheduling(
            {
              activityId: dest.activities[0].id,
              name: dest.activities[0].name,
              day: 1,
              visitStartTime: '20:30',
              durationMinutes: 90,
              transferMinutes: 15,
              costPerPersonINR: 0,
              openTime: dest.activities[0].openTime,
              closeTime: dest.activities[0].closeTime,
              lastEntryTime: dest.activities[0].lastEntryTime,
            },
            dest,
            constraints
          );
          if (visitPrev.validationError) collected.push(visitPrev.validationError);
        }
      }
    }

    expect(collected.length).toBeGreaterThan(20);
    for (const rawMsg of collected) {
      const cleaned = formatTripTimeText(rawMsg);
      expect(cleaned, `formatTripTimeText failed on: "${rawMsg}" -> "${cleaned}"`).not.toMatch(/\b(?:AM|PM|IST)\b/);
      expect(cleaned, `24h time survived in: "${rawMsg}" -> "${cleaned}"`).not.toMatch(
        /(?:^|[^\d])(?:1[3-9]|2[0-3]):\d{2}\b|\b0\d:\d{2}\b/
      );
    }
  });
});
