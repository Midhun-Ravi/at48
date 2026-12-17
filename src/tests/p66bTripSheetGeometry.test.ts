import { describe, expect, it } from 'vitest';
import {
  nextSnap,
  sheetHeightForSnap,
  snapFromHeight,
} from '../components/trip/tripSheetGeometry';

describe('P6-6b Trip Bottom Sheet Pure Geometry (nextSnap / snapFromHeight)', () => {
  it('cycles and steps peek <-> half <-> full without wrapping past ends for ArrowUp/ArrowDown', () => {
    expect(nextSnap('peek', 'cycle')).toBe('half');
    expect(nextSnap('half', 'cycle')).toBe('full');
    expect(nextSnap('full', 'cycle')).toBe('peek');

    expect(nextSnap('peek', 'up')).toBe('half');
    expect(nextSnap('half', 'up')).toBe('full');
    expect(nextSnap('full', 'up')).toBe('full');

    expect(nextSnap('full', 'down')).toBe('half');
    expect(nextSnap('half', 'down')).toBe('peek');
    expect(nextSnap('peek', 'down')).toBe('peek');
  });

  it('computes peek = min(148px, 28%), half = 50%, full = 92% and keeps >= 35% map visible on 320x568', () => {
    // 320x568 stage minus 56px header minus 96px BottomNav offset = 416px
    const stage320 = 568 - 56 - 96;
    const peek320 = sheetHeightForSnap('peek', stage320);
    const half320 = sheetHeightForSnap('half', stage320);
    const full320 = sheetHeightForSnap('full', stage320);

    expect(peek320).toBe(116); // Math.round(416 * 0.28) < 148
    expect(half320).toBe(208);
    expect(full320).toBe(383);
    // Remaining map height at half is 208px = 50% of stage (>= 35%) and 36.6% of full 568px viewport
    expect((stage320 - half320) / stage320).toBeGreaterThanOrEqual(0.35);
    expect((stage320 - half320) / 568).toBeGreaterThanOrEqual(0.35);

    // 390x844 stage = 692px: peek caps at 148px instead of 194px (28%)
    const stage390 = 844 - 56 - 96;
    expect(sheetHeightForSnap('peek', stage390)).toBe(148);
    expect(sheetHeightForSnap('half', stage390)).toBe(346);
    expect(sheetHeightForSnap('full', stage390)).toBe(637);
  });

  it('snaps dragged height cleanly to nearest snap point and honours strong swipe direction', () => {
    const stage375 = 667 - 56 - 96; // 515px -> peek 144, half 258, full 474
    expect(snapFromHeight(130, stage375)).toBe('peek');
    expect(snapFromHeight(240, stage375)).toBe('half');
    expect(snapFromHeight(440, stage375)).toBe('full');

    // Flick upward past peek midpoint biases to half/full cleanly
    expect(snapFromHeight(180, stage375, -60)).toBe('half');
    expect(snapFromHeight(300, stage375, -60)).toBe('full');

    // Flick downward biases toward peek/half
    expect(snapFromHeight(410, stage375, 60)).toBe('half');
    expect(snapFromHeight(220, stage375, 60)).toBe('peek');
  });
});
