import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../components/TripMap', () => ({ default: () => null }));
import {
  OOTY_ADD_PLACE_DURATION_SPECS,
  computeRoundedPlaceDurationMinutes,
  formatOotyAddPlaceBreakdown,
  getOotyCuratedAddAreas,
} from '../data/ootyData';
import { getDestination } from '../data/destinations';
import OotyCuratedPlacePicker from '../components/trip/OotyCuratedPlacePicker';
import TripAddPlacePanel from '../components/trip/TripAddPlacePanel';
import ScheduleScreen from '../screens/ScheduleScreen';
import type { TimetableEntry, UserConstraints } from '../types';

function makeConstraints(): UserConstraints {
  return {
    departureDateTime: '2026-12-12T08:00',
    returnDeadlineDateTime: '2026-12-13T20:30',
    pace: 'balanced',
    perPersonBudgetINR: 6000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
  };
}

function renderPickerHtml(props: {
  destinationId: string;
  currentActiveDay: number;
  dayFreeSlots?: TimetableEntry[];
}): string {
  return renderToStaticMarkup(
    createElement(TripAddPlacePanel, {
      destinationId: props.destinationId,
      currentActiveDay: props.currentActiveDay,
      dayFreeSlots: props.dayFreeSlots ?? [
        {
          id: 'free-1',
          category: 'FREE',
          label: 'Daytime free time',
          startTime: '2026-12-12T17:03',
          endTime: '2026-12-12T21:00',
          day: props.currentActiveDay,
        },
      ],
      existingCustomActivities: [],
      onAddCuratedStop: () => {},
      customPlaceName: '',
      setCustomPlaceName: () => {},
      customPlaceCategory: 'sightseeing',
      setCustomPlaceCategory: () => {},
      customPlaceDuration: 45,
      setCustomPlaceDuration: () => {},
      customPlaceTransfer: 15,
      setCustomPlaceTransfer: () => {},
      onSubmit: () => {},
      onClose: () => {},
    })
  );
}

describe('Ooty curated add-a-place list & prefill specs (Commit 2)', () => {
  it('computes all 8 non-default Ooty attraction durations from stay + travel rounded up to 15m', () => {
    expect(OOTY_ADD_PLACE_DURATION_SPECS).toHaveLength(8);

    const expected: Record<
      string,
      {
        stayMinutes: number;
        travelMinutes: number;
        kind: 'one-way' | 'round-trip';
        durationMinutes: number;
        costPerPersonINR: number;
        breakdown: string;
      }
    > = {
      'ooty-rose-garden': {
        stayMinutes: 60,
        travelMinutes: 7,
        kind: 'one-way',
        durationMinutes: 75,
        costPerPersonINR: 100,
        breakdown: '60 min stay + about 7 min travel',
      },
      'ooty-boat-house': {
        stayMinutes: 60,
        travelMinutes: 12,
        kind: 'one-way',
        durationMinutes: 75,
        costPerPersonINR: 0,
        breakdown: '60 min stay + about 12 min travel',
      },
      'ooty-tea-factory': {
        stayMinutes: 45,
        travelMinutes: 9,
        kind: 'one-way',
        durationMinutes: 60,
        costPerPersonINR: 20,
        breakdown: '45 min stay + about 9 min travel',
      },
      'ooty-st-stephens-church': {
        stayMinutes: 30,
        travelMinutes: 4,
        kind: 'one-way',
        durationMinutes: 45,
        costPerPersonINR: 0,
        breakdown: '30 min stay + about 4 min travel',
      },
      'ooty-pine-forest': {
        stayMinutes: 60,
        travelMinutes: 20,
        kind: 'one-way',
        durationMinutes: 90,
        costPerPersonINR: 0,
        breakdown: '60 min stay + about 20 min travel',
      },
      'ooty-pykara': {
        stayMinutes: 75,
        travelMinutes: 86,
        kind: 'round-trip',
        durationMinutes: 165,
        costPerPersonINR: 0,
        breakdown: '75 min stay + about 86 min round trip',
      },
      'ooty-needle-rock': {
        stayMinutes: 45,
        travelMinutes: 180,
        kind: 'round-trip',
        durationMinutes: 225,
        costPerPersonINR: 0,
        breakdown: '45 min stay + about 180 min round trip',
      },
      'ooty-avalanche': {
        stayMinutes: 180,
        travelMinutes: 132,
        kind: 'round-trip',
        durationMinutes: 315,
        costPerPersonINR: 0,
        breakdown: '180 min stay + about 132 min round trip',
      },
    };

    const groupedItems = getOotyCuratedAddAreas().flatMap(g => g.items);
    expect(groupedItems).toHaveLength(8);

    for (const item of groupedItems) {
      const exp = expected[item.attraction.id];
      expect(exp, `unexpected item ${item.attraction.id}`).toBeDefined();
      expect(item.spec.stayMinutes).toBe(exp.stayMinutes);
      expect(item.spec.travelMinutes).toBe(exp.travelMinutes);
      expect(item.spec.kind).toBe(exp.kind);
      expect(item.spec.sourceLegId.length).toBeGreaterThan(0);
      expect(computeRoundedPlaceDurationMinutes(item.spec.stayMinutes, item.spec.travelMinutes)).toBe(
        exp.durationMinutes
      );
      expect(item.durationMinutes).toBe(exp.durationMinutes);
      expect(item.spec.costPerPersonINR).toBe(exp.costPerPersonINR);
      expect(formatOotyAddPlaceBreakdown(item.spec)).toBe(exp.breakdown);
    }
  });

  it('renders Ooty curated list grouped by area, never shows Free for gate fees, and warns without blocking when free slot is tight', () => {
    const html = renderToStaticMarkup(
      createElement(OotyCuratedPlacePicker, {
        currentActiveDay: 2,
        maxFreeWindowMinutes: 60,
        existingCustomActivities: [],
        onAddCuratedStop: () => {},
      })
    ).replace(/&#x27;/g, "'");

    expect(html).toContain('Ooty places to add');
    expect(html).toContain('Add optional Ooty places to Day');
    expect(html).toContain('They are suggestions and never block your plan.');
    expect(html).toContain('Garden side');
    expect(html).toContain('Lake side');
    expect(html).toContain('On the way in or out');
    expect(html).toContain('Far extra');

    expect(html).toContain('60 min stay + about 7 min travel');
    expect(html).toContain('75 min stay + about 86 min round trip');
    expect(html).toContain('45 min stay + about 180 min round trip');
    expect(html).toContain('180 min stay + about 132 min round trip');

    expect(html).toContain('₹100 (official-site listing; additional fees might apply)');
    expect(html).toContain('₹20 (official-site listing)');
    expect(html).toContain('Fees vary, check at the gate');
    expect(html).not.toMatch(/\bFree\b/);
    expect(html).toContain('No food or fuel listed nearby');
    expect(html).toContain('May not fit Day 2. Try another day or a longer trip.');
    expect(html).toContain('Add to Day 2');

    // Every "Add to Day 2" button stays enabled even when warning shows
    const addButtons = html.match(/<button[^>]*>[\s\S]*?Add to Day 2[\s\S]*?<\/button>/g) ?? [];
    expect(addButtons).toHaveLength(8);
    for (const btn of addButtons) {
      expect(btn).not.toContain('disabled');
    }
  });

  it('does NOT render curated Ooty list for Mysuru, Coorg, or Nandi Hills', () => {
    for (const id of ['mysuru', 'coorg-madikeri', 'nandi-hills']) {
      const html = renderPickerHtml({ destinationId: id, currentActiveDay: 1 });
      expect(html).not.toContain('Ooty places to add');
      expect(html).not.toContain('Government Rose Garden');
      expect(html).not.toContain('Avalanche Lake');
    }
    const ootyHtml = renderPickerHtml({ destinationId: 'ooty', currentActiveDay: 1 });
    expect(ootyHtml).toContain('Ooty places to add');
  });

  it('keeps ScheduleScreen default Ooty trip anchored on Botanical & Doddabetta', () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        {
          initialEntries: [
            '/schedule/ooty?v=1&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&pace=balanced&budget=6000',
          ],
        },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/schedule/:id',
            element: createElement(ScheduleScreen, {
              inputs: makeConstraints(),
              setInputs: () => {},
            }),
          })
        )
      )
    );
    expect(html).toContain('Day 1 (0 stops)');
    expect(html).toContain('Day 2 (1 stop)');
    expect(html).not.toContain('Avalanche Lake');
    expect(getDestination('ooty')!.activities.map(a => a.id)).toEqual([
      'ooty-botanical',
      'ooty-doddabetta',
    ]);
  });
});
