import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { CANDIDATE_DESTINATIONS } from '../engine/recommendations';
import AppHeaderNav, { formatMyTripChipLabel, resolveDestinationsHref } from '../components/AppHeaderNav';
import { HelpSheetContent } from '../components/HelpSheetModal';
import {
  SAVED_TRIPS_CHANGED_EVENT,
  deleteSavedTrip,
  saveTrip,
  subscribeSavedTripsChanged,
} from '../utils/savedTrips';
import type { UserConstraints } from '../types';

const DEFAULTS: UserConstraints = {
  departureDateTime: '2026-12-19T08:00',
  returnDeadlineDateTime: '2026-12-20T20:30',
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

function installMockBrowserStorage() {
  const store = new Map<string, string>();
  const target = new EventTarget();
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const prevStorage = (globalThis as Record<string, unknown>).localStorage;

  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };

  const mockWindow = {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
    localStorage: mockLocalStorage,
  };

  (globalThis as Record<string, unknown>).window = mockWindow;
  (globalThis as Record<string, unknown>).localStorage = mockLocalStorage;

  return {
    target,
    restore: () => {
      if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
      else (globalThis as Record<string, unknown>).window = prevWindow;
      if (prevStorage === undefined) delete (globalThis as Record<string, unknown>).localStorage;
      else (globalThis as Record<string, unknown>).localStorage = prevStorage;
    },
  };
}

let cleanupStorage: (() => void) | null = null;
afterEach(() => {
  cleanupStorage?.();
  cleanupStorage = null;
});

describe('N1 Header Navigation, Help Sheet Coming Soon & Saved Trips Event', () => {
  it('renders "My Trip" without a number at 0 and "My Trip (n)" from 1 saved trip upward', () => {
    expect(formatMyTripChipLabel(0)).toBe('My Trip');
    expect(formatMyTripChipLabel(1)).toBe('My Trip (1)');
    expect(formatMyTripChipLabel(3)).toBe('My Trip (3)');

    const env = installMockBrowserStorage();
    cleanupStorage = env.restore;

    const htmlZero = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/'] },
        createElement(AppHeaderNav, { inputs: DEFAULTS, defaults: DEFAULTS })
      )
    );
    const plainZero = htmlZero.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    expect(plainZero).toContain('My Trip');
    expect(plainZero).not.toContain('My Trip (0)');
    expect(htmlZero).not.toContain('>Destinations<');

    saveTrip({
      destinationId: 'mysuru',
      destinationName: 'Mysuru',
      routeName: 'NH 275 / Bengaluru–Mysuru Expressway',
      departureDateTime: DEFAULTS.departureDateTime,
      returnDeadlineDateTime: DEFAULTS.returnDeadlineDateTime,
      pace: 'balanced',
      partySize: 2,
      perPersonBudgetINR: 6000,
      shareUrl: '/review/mysuru?dep=2026-12-19T08%3A00&ret=2026-12-20T20%3A30',
    });

    const htmlOne = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/schedule/mysuru'] },
        createElement(AppHeaderNav, { inputs: DEFAULTS, defaults: DEFAULTS })
      )
    );
    const plainOne = htmlOne.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    expect(plainOne).toContain('My Trip (1)');
    expect(plainOne).toContain('Destinations');
  });

  it('renders Coming soon block with approved heading, intro, all 8 candidate names only, and Photo credits inside HelpSheetModal', () => {
    const html = renderToStaticMarkup(createElement(HelpSheetContent));
    const plain = html
      .replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&#x27;/g, "'")
      .replace(/\s+/g, ' ');

    expect(plain).toContain('Coming soon');
    expect(plain).toContain('Places we are checking for future trips. You cannot plan these yet.');
    expect(CANDIDATE_DESTINATIONS).toHaveLength(8);
    for (const candidate of CANDIDATE_DESTINATIONS) {
      expect(plain).toContain(candidate.name);
      expect(plain).not.toContain(candidate.highlights);
    }
    expect(plain).toContain('Photo credits');
  });

  it('notifies saved-trips subscribers synchronously via at48:saved-trips-changed on saveTrip and deleteSavedTrip', () => {
    const env = installMockBrowserStorage();
    cleanupStorage = env.restore;

    const observedCounts: number[] = [];
    let rawEventsFired = 0;
    const onRaw = () => {
      rawEventsFired += 1;
    };
    env.target.addEventListener(SAVED_TRIPS_CHANGED_EVENT, onRaw);

    const unsubscribe = subscribeSavedTripsChanged(count => {
      observedCounts.push(count);
    });

    const first = saveTrip({
      destinationId: 'mysuru',
      destinationName: 'Mysuru',
      routeName: 'NH 275',
      departureDateTime: DEFAULTS.departureDateTime,
      returnDeadlineDateTime: DEFAULTS.returnDeadlineDateTime,
      pace: 'balanced',
      partySize: 2,
      perPersonBudgetINR: 6000,
      shareUrl: '/review/mysuru?dep=2026-12-19T08%3A00&ret=2026-12-20T20%3A30',
    });

    saveTrip({
      destinationId: 'ooty',
      destinationName: 'Ooty',
      routeName: 'Mysuru, Bandipur and Gudalur',
      departureDateTime: DEFAULTS.departureDateTime,
      returnDeadlineDateTime: DEFAULTS.returnDeadlineDateTime,
      pace: 'balanced',
      partySize: 2,
      perPersonBudgetINR: 6000,
      shareUrl: '/review/ooty?dep=2026-12-19T08%3A00&ret=2026-12-20T20%3A30',
    });

    deleteSavedTrip(first.id);

    expect(rawEventsFired).toBe(3);
    expect(observedCounts).toEqual([1, 2, 1]);

    unsubscribe();
    env.target.removeEventListener(SAVED_TRIPS_CHANGED_EVENT, onRaw);
  });

  it('hides Destinations on "/" until customized or active in URL, and preserves active trip query params on other routes', () => {
    expect(
      resolveDestinationsHref({
        pathname: '/',
        search: '',
        inputs: DEFAULTS,
        defaults: DEFAULTS,
      })
    ).toBeNull();

    const withCustomInputs = resolveDestinationsHref({
      pathname: '/',
      search: '',
      inputs: { ...DEFAULTS, partySize: 4 },
      defaults: DEFAULTS,
    });
    expect(withCustomInputs).toContain('/compare?');
    expect(withCustomInputs).toContain('party=4');

    const fromScheduleUrl = resolveDestinationsHref({
      pathname: '/schedule/ooty',
      search: '?dep=2026-12-26T07%3A00&ret=2026-12-28T20%3A00&party=3&pace=relaxed',
      inputs: DEFAULTS,
      defaults: DEFAULTS,
    });
    expect(fromScheduleUrl).toBe(
      '/compare?dep=2026-12-26T07%3A00&ret=2026-12-28T20%3A00&party=3&pace=relaxed'
    );
  });
});
