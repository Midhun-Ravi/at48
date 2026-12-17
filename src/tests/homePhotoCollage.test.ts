import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { UserConstraints } from '../types';
import { buildShareableParams } from '../utils/tripShare';

vi.mock('../components/TripMap', () => ({ default: () => null }));

import App from '../App';
import InputScreen, { buildExampleTripPath } from '../screens/InputScreen';

const HERO_FILES = [
  '/images/destinations/mysuru.jpg',
  '/images/destinations/ooty.jpg',
  '/images/destinations/coorg-madikeri.jpg',
  '/images/destinations/nandi-hills.jpg',
];

const SAMPLE_INPUTS: UserConstraints = {
  departureDateTime: '2026-12-26T08:00',
  returnDeadlineDateTime: '2026-12-27T20:30',
  pace: 'balanced',
  perPersonBudgetINR: 8000,
  partySize: 2,
  drivingAdjustmentMinutes: 0,
  simulateDelayMinutes: 0,
  disabledActivityIds: [],
  selectedPitstopIds: [],
  organizerName: '',
  planningMode: 'group',
  destinationAdjustments: {},
};

function noop(): void {
  // Test callback stub
}

function renderApp(url: string): string {
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [url] }, createElement(App)));
}

function renderHome(): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ['/'] },
      createElement(InputScreen, { inputs: SAMPLE_INPUTS, setInputs: noop })
    )
  );
}

function collageBlock(html: string): string | null {
  return html.match(/<div\b[^>]*data-home-collage[^>]*>[\s\S]*?<\/div>/)?.[0] ?? null;
}

function imgTags(fragment: string): string[] {
  return [...fragment.matchAll(/<img\b[^>]*>/g)].map(m => m[0]);
}

function attr(tag: string, name: string): string | undefined {
  return tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
}

function visibleText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

describe('Home photo collage and unchanged planner form', () => {
  it('renders on "/" with exactly the four MVP hero files, each with width, height, lazy loading, async decoding and empty alt', () => {
    const block = collageBlock(renderApp('/'));
    expect(block).not.toBeNull();
    expect(attr(block!, 'aria-hidden')).toBe('true');

    const imgs = imgTags(block!);
    expect(imgs.map(tag => attr(tag, 'src'))).toEqual(HERO_FILES);
    for (const tag of imgs) {
      expect(Number(attr(tag, 'width'))).toBeGreaterThan(0);
      expect(Number(attr(tag, 'height'))).toBeGreaterThan(0);
      expect(attr(tag, 'loading')).toBe('lazy');
      expect(attr(tag, 'decoding')).toBe('async');
      expect(attr(tag, 'alt')).toBe('');
    }
  });

  it('keeps the collage outside the three-step list', () => {
    const html = renderHome();
    const steps = html.match(/<ul\b[^>]*data-home-steps[^>]*>[\s\S]*?<\/ul>/)?.[0];
    expect(steps).toBeDefined();
    expect(steps).not.toContain('data-home-collage');
    expect(collageBlock(html)).not.toBeNull();
  });

  it('renders the collage only on the Home route', () => {
    const query = buildShareableParams('ooty', SAMPLE_INPUTS).toString();
    for (const url of ['/compare', `/schedule/ooty?${query}`, `/review/ooty?${query}`]) {
      const html = renderApp(url);
      expect(html, url).not.toContain('data-home-collage');
    }
  });

  it('keeps every planner form string, in order, and the example trip URL unchanged', () => {
    const html = renderHome();
    const text = visibleText(html);
    const expectedInOrder = [
      'Check your weekend road trip before you go.',
      'Will you be back by Sunday?',
      'Tell us when you leave and when you must be home. @48 checks the drive, a 20% traffic cushion and opening hours where known, before you go.',
      'When',
      'This weekend',
      'Next weekend',
      'Pick dates',
      'Who',
      '2 travelers · 1 car · 1 room',
      'Return home by (IST)',
      'Sun 8:30 pm',
      'Adjust details (leave 8:00 am · budget ₹8,000/person)',
      'See results →',
      'See an example trip',
      'No account required · Free',
      'Set your window.',
      'See what fits.',
      'Plan the day.',
    ];
    let cursor = -1;
    for (const s of expectedInOrder) {
      const at = text.indexOf(s, cursor + 1);
      expect(at, `"${s}" missing or out of order`).toBeGreaterThan(cursor);
      cursor = at;
    }

    const exampleHref = html.match(/<a\b[^>]*href="([^"]*)"[^>]*>See an example trip<\/a>/)?.[1]?.replace(/&amp;/g, '&');
    expect(exampleHref).toBe(buildExampleTripPath());
    expect(exampleHref).toMatch(/^\/schedule\/mysuru\?.*\bguest=1\b/);
  });
});
