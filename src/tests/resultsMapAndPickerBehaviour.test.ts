import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import CompareScreen from '../screens/CompareScreen';
import ResultsMap from '../components/ResultsMap';
import { getDestinationRecommendations } from '../engine/recommendations';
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

function renderCompareHtml(search = ''): string {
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
            inputs: DEFAULT_CONSTRAINTS,
            setInputs: () => {},
          }),
        })
      )
    )
  );
}

describe('R3a Results Map, Picker & Default Best Fit Selection', () => {
  it('selects Best fit by default on open with aria-pressed="true" on exactly one picker tile', () => {
    const html = renderCompareHtml();
    const recs = getDestinationRecommendations(DEFAULT_CONSTRAINTS).filter(
      r => r.isVerified && r.destination && r.feasibility
    );
    const bestFit = recs[0].destination!;

    const pressedTrue = [...html.matchAll(/data-dest-picker="([^"]+)"[^>]*aria-pressed="true"/g)];
    const pressedFalse = [...html.matchAll(/data-dest-picker="([^"]+)"[^>]*aria-pressed="false"/g)];
    expect(pressedTrue).toHaveLength(1);
    expect(pressedFalse).toHaveLength(3);
    expect(pressedTrue[0][1]).toBe(bestFit.id);

    const h2Match = html.match(/<h2\b[^>]*>([^<]+)<\/h2>/);
    expect(h2Match?.[1].trim()).toBe(bestFit.name);
    expect(html).toContain(`Showing route to ${bestFit.name}, ${bestFit.oneWayDistanceKm} km`);
  });

  it('switches aria-pressed, detail panel heading, Plan link, and live map status when selection changes', () => {
    const recs = getDestinationRecommendations(DEFAULT_CONSTRAINTS).filter(
      r => r.isVerified && r.destination && r.feasibility
    );

    for (const rec of recs) {
      const d = rec.destination!;
      const html = renderCompareHtml(`?select=${d.id}`);
      const pressedTrue = [...html.matchAll(/data-dest-picker="([^"]+)"[^>]*aria-pressed="true"/g)];
      expect(pressedTrue).toHaveLength(1);
      expect(pressedTrue[0][1]).toBe(d.id);

      const h2Match = html.match(/<h2\b[^>]*>([^<]+)<\/h2>/);
      expect(h2Match?.[1].trim()).toBe(d.name);
      expect(html).toContain(`aria-label="Plan this trip to ${d.name}"`);
      expect(html).toContain(`Showing route to ${d.name}, ${d.oneWayDistanceKm} km`);
    }
  });

  it('renders ResultsMap safely on the server with role="region", aria-label, polite live status, and zero OSRM fetches', () => {
    const html = renderToStaticMarkup(
      createElement(ResultsMap, {
        destinations: [
          { id: 'mysuru', name: 'Mysuru', distanceKm: 145 },
          { id: 'ooty', name: 'Ooty', distanceKm: 305 },
        ],
        selectedDestId: 'ooty',
        onSelectDestination: () => {},
      })
    );

    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Destination routes map"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('Showing route to Ooty, 305 km');

    const resultsMapSrc = fs.readFileSync(path.resolve(__dirname, '../components/ResultsMap.tsx'), 'utf8');
    const resultsCanvasSrc = fs.readFileSync(path.resolve(__dirname, '../components/ResultsMapCanvas.tsx'), 'utf8');
    expect(resultsMapSrc + resultsCanvasSrc).not.toContain('project-osrm.org');
    expect(resultsMapSrc + resultsCanvasSrc).not.toMatch(/\bfetch\s*\(/);
  });
});
