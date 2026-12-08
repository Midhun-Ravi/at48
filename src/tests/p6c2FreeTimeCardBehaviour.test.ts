import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../components/TripMap', () => ({ default: () => null }));

import ScheduleScreen from '../screens/ScheduleScreen';
import { getPlacesForDestination } from '../data/routePlaces';
import { MAP_COLORS } from '../styles/mapColors';
import type { UserConstraints } from '../types';

const SAMPLE_CONSTRAINTS: UserConstraints = {
  departureDateTime: '2026-12-12T08:00',
  returnDeadlineDateTime: '2026-12-13T20:30',
  pace: 'balanced',
  perPersonBudgetINR: 6000,
  partySize: 2,
  drivingAdjustmentMinutes: 0,
  simulateDelayMinutes: 0,
  disabledActivityIds: [],
  selectedPitstopIds: ['maddur-tiffanys'],
  organizerName: '',
  planningMode: 'group',
  destinationAdjustments: {},
};

describe('P6-C2 Free-Time Card Behaviour & Co-occurring Map Pin Types', () => {
  it('renders Schedule free-time card with dashed border-strong outline and "Evening free time" title (without FREE pill)', () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        {
          initialEntries: [
            '/schedule/mysuru?v=1&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&budget=6000&party=2&pace=balanced',
          ],
        },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/schedule/:id',
            element: createElement(ScheduleScreen, {
              inputs: SAMPLE_CONSTRAINTS,
              setInputs: () => {},
            }),
          })
        )
      )
    );

    const titleIdx = html.indexOf('>Evening free time<');
    expect(titleIdx).toBeGreaterThan(-1);

    // Find the nearest ancestor card wrapper opening tag before the rendered free-time heading
    const beforeTitle = html.slice(0, titleIdx);
    const cardOpenings = [...beforeTitle.matchAll(/<div class="([^"]*rounded-xl[^"]*)"/g)];
    expect(cardOpenings.length).toBeGreaterThan(0);

    const freeTimeCardClass = cardOpenings[cardOpenings.length - 1][1];
    expect(freeTimeCardClass).toContain('border-dashed');
    expect(freeTimeCardClass).toContain('border-border-strong');

    const cardSlice = html.slice(cardOpenings[cardOpenings.length - 1].index!, titleIdx + 400);
    expect(cardSlice).toContain('Evening free time');
    expect(cardSlice).not.toMatch(/>\s*Free\s*<\/span>/i);
  });

  it('confirms attraction and selected-pitstop pins appear on the same destination map with distinct shapes', () => {
    const mysuruPlaces = getPlacesForDestination('mysuru');
    const hasAttraction = mysuruPlaces.some(p => p.type === 'attraction');
    const hasSelectedPitstop = mysuruPlaces.some(
      p => p.type === 'pitstop' && p.pitstopId === 'maddur-tiffanys'
    );

    expect(hasAttraction).toBe(true);
    expect(hasSelectedPitstop).toBe(true);
    expect(MAP_COLORS.attraction.shape).toBe('diamond');
    expect(MAP_COLORS.pitstopSelected.shape).toBe('circle');
    expect(MAP_COLORS.attraction.shape).not.toBe(MAP_COLORS.pitstopSelected.shape);
  });
});
