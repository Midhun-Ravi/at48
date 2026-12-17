import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { UserConstraints } from '../types';
import { buildShareableParams } from '../utils/tripShare';

vi.mock('../components/TripMap', () => ({ default: () => null }));

import App from '../App';
import InputScreen, { buildExampleTripPath } from '../screens/InputScreen';

const CSS = fs.readFileSync(path.resolve(__dirname, '../index.css'), 'utf8');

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

/** Each scene renders as <div data-home-scene=...><svg>...</svg></div>. */
function sceneBlocks(html: string): { variant: string; open: string; inner: string }[] {
  return [...html.matchAll(/(<div\b[^>]*data-home-scene="(band|panel)"[^>]*>)([\s\S]*?<\/svg>)<\/div>/g)].map(m => ({
    variant: m[2],
    open: m[1],
    inner: m[3],
  }));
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

/** Index just past the `}` that closes the block whose `{` is the first one at or after `from`. */
function blockEnd(css: string, from: number): number {
  let depth = 0;
  for (let i = css.indexOf('{', from); i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}') depth--;
    if (depth === 0) return i + 1;
  }
  return css.length;
}

/** The first `@media (prefers-reduced-motion: no-preference) { ... }` block, and the CSS without it. */
function splitReducedMotionBlock(css: string): { inside: string; outside: string } {
  const start = css.indexOf('@media (prefers-reduced-motion: no-preference)');
  if (start === -1) return { inside: '', outside: css };
  const end = blockEnd(css, start);
  return { inside: css.slice(start, end), outside: css.slice(0, start) + css.slice(end) };
}

/** Every `@keyframes hs-*` rule as [name, body]. */
function sceneKeyframes(css: string): [string, string][] {
  return [...css.matchAll(/@keyframes\s+(hs-[\w-]+)\s*\{/g)].map(m => [m[1], css.slice(m.index!, blockEnd(css, m.index!))]);
}

describe('Home hero scene (decorative)', () => {
  it('renders a band and a panel on "/", both aria-hidden, with no text nodes and nothing focusable', () => {
    const blocks = sceneBlocks(renderApp('/'));
    expect(blocks.map(b => b.variant)).toEqual(['band', 'panel']);
    for (const b of blocks) {
      expect(b.open).toMatch(/\saria-hidden="true"/);
      expect(b.open).toMatch(/class="[^"]*\bhs\b/);
      expect(visibleText(b.inner)).toBe('');
      expect(b.inner).not.toMatch(/<(?:a|button|input|select|textarea|title|text|desc|foreignObject)\b/i);
      expect(b.inner).not.toMatch(/\btabindex=/i);
      expect(b.inner).toMatch(/<svg\b[^>]*focusable="false"/);
    }
  });

  it('keeps the scene outside the planner card: band before the kicker line, panel after the card', () => {
    const html = renderHome();
    const at = (s: string) => html.indexOf(s);
    expect(at('data-home-scene="band"')).toBeGreaterThan(-1);
    expect(at('data-home-scene="band"')).toBeLessThan(at('Check your weekend road trip before you go.'));
    expect(at('data-home-scene="panel"')).toBeGreaterThan(at('No account required · Free'));
    const steps = html.match(/<ul\b[^>]*data-home-steps[^>]*>[\s\S]*?<\/ul>/)?.[0];
    expect(steps).not.toContain('data-home-scene');
  });

  it('renders the scene only on the Home route', () => {
    const query = buildShareableParams('ooty', SAMPLE_INPUTS).toString();
    for (const url of ['/compare', `/schedule/ooty?${query}`, `/review/ooty?${query}`]) {
      expect(renderApp(url), url).not.toContain('data-home-scene');
    }
  });

  it('runs scene animations only inside prefers-reduced-motion: no-preference, animating transform and opacity only', () => {
    const { inside, outside } = splitReducedMotionBlock(CSS);
    expect(inside).toMatch(/\.hs-car-panel\s*\{\s*animation:\s*hs-car-panel\b/);
    expect(inside).toMatch(/\.hs-ring\s*\{\s*animation:\s*hs-pulse\b/);
    expect(inside).toMatch(/\.hs\[data-paused\][^{]*\{\s*animation-play-state:\s*paused/);
    expect(outside).not.toMatch(/animation(?:-name)?:\s*hs-/);
    expect(CSS).toMatch(/\.hs\s*\{[^}]*pointer-events:\s*none/);

    const keyframes = sceneKeyframes(CSS);
    expect(keyframes.length).toBeGreaterThanOrEqual(6);
    for (const [name, body] of keyframes) {
      const props = [...body.matchAll(/([a-z-]+)\s*:/g)].map(m => m[1]);
      expect(props.length, name).toBeGreaterThan(0);
      expect(props.filter(p => p !== 'transform' && p !== 'opacity'), name).toEqual([]);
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
