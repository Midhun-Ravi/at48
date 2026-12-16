import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { UserConstraints } from '../types';
import { buildShareableParams } from '../utils/tripShare';
import { resolveThemeToken } from './helpers/themeTokens';

vi.mock('../components/TripMap', () => ({
  default: () => null,
}));

import App from '../App';
import CompareScreen from '../screens/CompareScreen';
import InputScreen from '../screens/InputScreen';
import ReviewScreen from '../screens/ReviewScreen';
import ScheduleScreen from '../screens/ScheduleScreen';

const HERO_LINE = 'Check your weekend road trip before you go.';

const EXPECTED_STEPS = [
  {
    title: 'Set your window.',
    body: 'Pick when you leave and when you must be home.',
  },
  {
    title: 'See what fits.',
    body: 'Each place gets an honest verdict: Comfortable, Tight Schedule or Not Recommended.',
  },
  {
    title: 'Plan the day.',
    body: 'Add stops, change how long you stay, and share the link. No account needed.',
  },
] as const;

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

function stripTags(fragment: string): string {
  return fragment.replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const channels = hexToRgb(hex).map(v => {
    const srgb = v / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Home / Plan page hero and three-step strip', () => {
  it('renders the hero line once above the existing card, keeps one h1 and unchanged card fields', () => {
    const appHtml = renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: ['/'] }, createElement(App))
    );
    const decodedText = stripTags(appHtml.replace(/&amp;/g, '&'));

    expect(decodedText.split(HERO_LINE).length - 1).toBe(1);
    expect(decodedText.indexOf(HERO_LINE)).toBeLessThan(
      decodedText.indexOf('Will you be back by Sunday?')
    );

    // Strictly one <h1> (the existing card heading) and no <h2>/<h3> skipping hierarchy
    const h1Matches = appHtml.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g) ?? [];
    expect(h1Matches).toHaveLength(1);
    expect(stripTags(h1Matches[0] ?? '')).toBe('Will you be back by Sunday?');
    expect(appHtml).not.toMatch(/<h[23]\b/);

    // Existing card fields & links stay intact
    expect(decodedText).toContain('When');
    expect(decodedText).toContain('This weekend');
    expect(decodedText).toContain('Next weekend');
    expect(decodedText).toContain('Pick dates');
    expect(decodedText).toContain('Who');
    expect(decodedText).toContain('Return home by (IST)');
    expect(decodedText).toContain('Adjust details');
    expect(decodedText).toContain('See results →');
    expect(decodedText).toContain('See an example trip');
    expect(decodedText).toContain('No account required · Free');

    // InputScreen mounted at /plan preserves the same single hero and card
    const planScreenHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/plan'] },
        createElement(InputScreen, { inputs: SAMPLE_INPUTS, setInputs: noop })
      )
    );
    expect(stripTags(planScreenHtml).split(HERO_LINE).length - 1).toBe(1);
  });

  it('renders the three steps in order with exact text, no numbers, no images, and zero interactive elements', () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/'] },
        createElement(InputScreen, { inputs: SAMPLE_INPUTS, setInputs: noop })
      )
    );

    const listMatch = html.match(/<ul\b[^>]*data-home-steps[^>]*>([\s\S]*?)<\/ul>/);
    expect(listMatch).not.toBeNull();
    const listHtml = listMatch![0];
    const items = [...listMatch![1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(m => m[1]);
    expect(items).toHaveLength(3);

    items.forEach((itemHtml, idx) => {
      const itemText = stripTags(itemHtml);
      expect(itemText).toBe(`${EXPECTED_STEPS[idx].title} ${EXPECTED_STEPS[idx].body}`);
      expect(itemText).not.toMatch(/^[123][.)]/);
    });

    // No images, no numbers badges, and completely out of tab order / screen-reader noise
    expect(listHtml).not.toMatch(/<img\b/i);
    expect(listHtml).not.toMatch(/<svg\b/i);
    expect(listHtml).not.toMatch(/<button\b/i);
    expect(listHtml).not.toMatch(/<a\b/i);
    expect(listHtml).not.toMatch(/<input\b/i);
    expect(listHtml).not.toMatch(/\btabindex\s*=/i);
    expect(listHtml).not.toMatch(/\brole\s*=\s*["'](?:button|link)["']/i);
  });

  it('does not render the hero line or three-step strip on Results, Trip, or Review pages', () => {
    const compareHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/compare'] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/compare',
            element: createElement(CompareScreen, { inputs: SAMPLE_INPUTS, setInputs: noop }),
          })
        )
      )
    );
    expect(compareHtml).toContain('Where to go');
    expect(compareHtml).not.toContain(HERO_LINE);
    expect(compareHtml).not.toContain('data-home-steps');
    expect(compareHtml).not.toContain(EXPECTED_STEPS[0].body);

    const query = buildShareableParams('ooty', SAMPLE_INPUTS).toString();
    const scheduleHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [`/schedule/ooty?${query}`] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/schedule/:id',
            element: createElement(ScheduleScreen, { inputs: SAMPLE_INPUTS, setInputs: noop }),
          })
        )
      )
    );
    expect(scheduleHtml).not.toContain('Trip Link Could Not Be Loaded');
    expect(scheduleHtml).toContain('Ooty');
    expect(scheduleHtml).not.toContain(HERO_LINE);
    expect(scheduleHtml).not.toContain('data-home-steps');
    expect(scheduleHtml).not.toContain(EXPECTED_STEPS[0].body);

    const reviewHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [`/review/ooty?${query}`] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/review/:id',
            element: createElement(ReviewScreen, { inputs: SAMPLE_INPUTS, setInputs: noop }),
          })
        )
      )
    );
    expect(reviewHtml).not.toContain('Trip Link Could Not Be Loaded');
    expect(reviewHtml).toContain('Ooty');
    expect(reviewHtml).not.toContain(HERO_LINE);
    expect(reviewHtml).not.toContain('data-home-steps');
    expect(reviewHtml).not.toContain(EXPECTED_STEPS[0].body);
  });

  it('meets WCAG AA (>= 4.5:1) contrast tokens for hero and step text on cream surface', () => {
    const ink = resolveThemeToken('--color-ink');
    const muted = resolveThemeToken('--color-muted');
    const cream = resolveThemeToken('--color-surface-cream');

    expect(contrastRatio(ink, cream)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(muted, cream)).toBeGreaterThanOrEqual(4.5);
  });
});
