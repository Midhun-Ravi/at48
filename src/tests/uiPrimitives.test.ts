import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Button, { type ButtonVariant } from '../components/ui/Button';
import TactileButton from '../components/ui/TactileButton';
import Badge from '../components/ui/Badge';
import Card from '../components/ui/Card';
import {
  getNextTrapElement,
  selectInitialFocusIndex,
  shouldMakeBodyScrollableRegion,
} from '../components/ui/Modal';

describe('UI Primitives (5b)', () => {
  it('re-exports Button as TactileButton so legacy imports stay thin and identical', () => {
    expect(TactileButton).toBe(Button);
  });

  it('renders every approved Button variant with tokenized palette classes', () => {
    const cases: Array<{ variant: ButtonVariant; expectedClass: string }> = [
      { variant: 'primary', expectedClass: 'bg-brand-strong' },
      { variant: 'secondary', expectedClass: 'bg-white' },
      { variant: 'forest', expectedClass: 'bg-surface-peach' },
      { variant: 'ghost', expectedClass: 'bg-transparent' },
      { variant: 'whatsapp', expectedClass: 'bg-whatsapp' },
    ];

    for (const { variant, expectedClass } of cases) {
      const html = renderToStaticMarkup(createElement(Button, { variant }, `Label-${variant}`));
      expect(html).toContain(expectedClass);
      if (variant !== 'primary') {
        expect(html).not.toContain('bg-brand-strong');
      }
      expect(html).toContain('focus-visible:ring-brand-strong');
      expect(html).toContain('focus-visible:ring-offset-white');
      expect(html).toContain('motion-reduce:transition-none');
    }
  });

  it('applies compact 44px pseudo hit-area classes without growing visual button box', () => {
    const html = renderToStaticMarkup(
      createElement(Button, { size: 'sm', touchTarget: 'compact-44' }, 'Edit'),
    );
    expect(html).toContain('after:min-h-[44px]');
    expect(html).toContain('after:min-w-[44px]');
    expect(html.split(/\s+/)).not.toContain('min-h-[44px]');

    const fullHtml = renderToStaticMarkup(
      createElement(Button, { size: 'sm', touchTarget: 'min-44' }, 'Copy Text Summary'),
    );
    const fullClasses = (fullHtml.match(/class="([^"]+)"/)?.[1] || '').split(/\s+/);
    expect(fullClasses).toContain('min-h-[44px]');
  });

  it('renders Badge tones and Card dashed / solid surfaces cleanly', () => {
    const tightBadge = renderToStaticMarkup(createElement(Badge, { tone: 'tight' }, 'Tight'));
    expect(tightBadge).toContain('bg-verdict-tight-bg');
    expect(tightBadge).toContain('text-verdict-tight');

    const dashedCard = renderToStaticMarkup(
      createElement(Card, { surface: 'peach', dashed: true }, 'Rest buffer'),
    );
    expect(dashedCard).toContain('border-dashed');
    expect(dashedCard).toContain('bg-surface-peach');
  });

  it('cycles Modal focus trap forwards and backwards accurately', () => {
    const items = ['btn-close', 'day-1', 'day-2', 'btn-cancel', 'btn-confirm'];
    expect(getNextTrapElement(items, 'btn-confirm', false)).toBe('btn-close');
    expect(getNextTrapElement(items, 'btn-close', true)).toBe('btn-confirm');
    expect(getNextTrapElement(items, 'day-1', false)).toBe('day-2');
    expect(getNextTrapElement(items, 'btn-cancel', true)).toBe('day-2');
    expect(getNextTrapElement(items, null, false)).toBe('btn-close');
    expect(getNextTrapElement(items, null, true)).toBe('btn-confirm');
    expect(getNextTrapElement([], null, false)).toBeNull();
  });

  it('selects Cancel / Keep / Back button first when modal initialFocus="cancel"', () => {
    const labels = ['Close dialog', 'Day 1', 'Day 2', 'Cancel', 'Confirm & Apply Move'];
    expect(selectInitialFocusIndex(labels, 'cancel')).toBe(3);
    expect(selectInitialFocusIndex(labels, 'first')).toBe(0);
    expect(selectInitialFocusIndex(['Close dialog', 'Select Koramangala'], 'cancel')).toBe(0);
    expect(selectInitialFocusIndex([], 'cancel')).toBe(-1);
  });

  it('makes Modal body a keyboard-focusable region ONLY when scrollable and free of focusable controls', () => {
    // Scrollable without focusable content (e.g. DestinationGuideModal on mobile) -> reachable region
    expect(shouldMakeBodyScrollableRegion(900, 480, 0)).toBe(true);
    // Scrollable WITH focusable controls inside body (e.g. Move, VisitEditor, OriginPicker) -> no extra tab stop
    expect(shouldMakeBodyScrollableRegion(900, 480, 3)).toBe(false);
    // Non-scrollable without focusable content (<= 1px rounding slack) -> no unnecessary tab stop
    expect(shouldMakeBodyScrollableRegion(480, 480, 0)).toBe(false);
    expect(shouldMakeBodyScrollableRegion(481, 480, 0)).toBe(false);
  });
});
