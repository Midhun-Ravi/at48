import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import TimelineCategoryIcon, { resolveTimelineCategoryIcon } from '../components/TimelineCategoryIcon';
import type { TimelineCategory } from '../types';

describe('TimelineCategoryIcon (4e)', () => {
  const cases: Array<{
    label: string;
    category: TimelineCategory;
    isRestBuffer?: boolean;
    isEvening?: boolean;
    expectedName: string;
    expectedClassToken: string;
  }> = [
    { label: 'DRIVE -> Route', category: 'DRIVE', expectedName: 'Route', expectedClassToken: 'lucide-route' },
    { label: 'PITSTOP -> Coffee', category: 'PITSTOP', expectedName: 'Coffee', expectedClassToken: 'lucide-coffee' },
    { label: 'MEAL -> Utensils', category: 'MEAL', expectedName: 'Utensils', expectedClassToken: 'lucide-utensils' },
    { label: 'WAIT -> Hourglass', category: 'WAIT', expectedName: 'Hourglass', expectedClassToken: 'lucide-hourglass' },
    { label: 'TRANSFER -> Car', category: 'TRANSFER', expectedName: 'Car', expectedClassToken: 'lucide-car' },
    { label: 'CHECK_IN -> BedDouble', category: 'CHECK_IN', expectedName: 'BedDouble', expectedClassToken: 'lucide-bed-double' },
    { label: 'REST (overnight) -> BedDouble', category: 'REST', isRestBuffer: false, expectedName: 'BedDouble', expectedClassToken: 'lucide-bed-double' },
    { label: 'REST (rest buffer) -> Armchair', category: 'REST', isRestBuffer: true, expectedName: 'Armchair', expectedClassToken: 'lucide-armchair' },
    { label: 'FREE (day) -> Sun', category: 'FREE', isEvening: false, expectedName: 'Sun', expectedClassToken: 'lucide-sun' },
    { label: 'FREE (evening) -> Moon', category: 'FREE', isEvening: true, expectedName: 'Moon', expectedClassToken: 'lucide-moon' },
  ];

  it.each(cases)('maps $label explicitly', ({ category, isRestBuffer, isEvening, expectedName, expectedClassToken }) => {
    const resolved = resolveTimelineCategoryIcon(category, { isRestBuffer, isEvening });
    expect(resolved?.name).toBe(expectedName);

    const html = renderToStaticMarkup(
      createElement(TimelineCategoryIcon, { category, isRestBuffer, isEvening }),
    );
    expect(html).toContain('<svg');
    expect(html).toContain(expectedClassToken);
    expect(html).toContain('aria-hidden="true"');
  });

  it('never falls back to Utensils on WAIT or CHECK_IN', () => {
    const waitHtml = renderToStaticMarkup(createElement(TimelineCategoryIcon, { category: 'WAIT' }));
    const checkInHtml = renderToStaticMarkup(createElement(TimelineCategoryIcon, { category: 'CHECK_IN' }));
    expect(waitHtml).not.toContain('lucide-utensils');
    expect(checkInHtml).not.toContain('lucide-utensils');
  });

  it('renders NO icon for unknown categories or ACTIVITY stop badges', () => {
    expect(resolveTimelineCategoryIcon('UNKNOWN_CATEGORY')).toBeNull();
    expect(resolveTimelineCategoryIcon('UNKNOWN_CATEGORY', { isRestBuffer: true })).toBeNull();
    expect(resolveTimelineCategoryIcon('')).toBeNull();
    expect(resolveTimelineCategoryIcon('ACTIVITY')).toBeNull();

    expect(renderToStaticMarkup(createElement(TimelineCategoryIcon, { category: 'UNKNOWN_CATEGORY' }))).toBe('');
    expect(renderToStaticMarkup(createElement(TimelineCategoryIcon, { category: '' }))).toBe('');
    expect(renderToStaticMarkup(createElement(TimelineCategoryIcon, { category: 'ACTIVITY' }))).toBe('');
  });
});
