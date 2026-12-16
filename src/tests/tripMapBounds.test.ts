import { describe, expect, it } from 'vitest';
import { computeTripMapBoundsPadding } from '../utils/tripMapBounds';
import { sheetHeightForSnap } from '../components/trip/tripSheetGeometry';

describe('TripMap fitBounds padding helper (computeTripMapBoundsPadding)', () => {
  it('returns symmetric 35px padding on desktop (isCompact = false) across all snaps', () => {
    for (const sheetSnap of ['peek', 'half', 'full'] as const) {
      const pad = computeTripMapBoundsPadding({
        isCompact: false,
        sheetSnap,
        stageHeightPx: 728,
      });
      expect(pad.paddingTopLeft).toEqual([35, 35]);
      expect(pad.paddingBottomRight).toEqual([35, 35]);
      expect(pad.bottomInsetPx).toBe(35);
      expect(pad.shouldFit).toBe(true);
    }
  });

  it('computes exact bottom inset above peek and half sheets at 320, 375, 390 and 768 stages', () => {
    const stages = [
      { label: '320x568', stageH: 568 - 56 - 96 }, // 416
      { label: '375x667', stageH: 667 - 56 - 96 }, // 515
      { label: '390x844', stageH: 844 - 56 - 96 }, // 692
      { label: '768x1024', stageH: 1024 - 56 - 96 }, // 872
    ];

    for (const { label, stageH } of stages) {
      const peek = computeTripMapBoundsPadding({
        isCompact: true,
        sheetSnap: 'peek',
        stageHeightPx: stageH,
      });
      const half = computeTripMapBoundsPadding({
        isCompact: true,
        sheetSnap: 'half',
        stageHeightPx: stageH,
      });

      const expectedPeekBottom = sheetHeightForSnap('peek', stageH) + 16;
      const expectedHalfBottom = sheetHeightForSnap('half', stageH) + 16;

      expect(peek.bottomInsetPx, `${label} peek`).toBe(expectedPeekBottom);
      expect(peek.paddingTopLeft).toEqual([24, 24]);
      expect(peek.paddingBottomRight).toEqual([24, expectedPeekBottom]);
      expect(peek.shouldFit).toBe(true);

      expect(half.bottomInsetPx, `${label} half`).toBe(expectedHalfBottom);
      expect(half.paddingBottomRight).toEqual([24, expectedHalfBottom]);
      expect(half.shouldFit).toBe(true);
      // Route fit box stays completely above the top edge of the half sheet with >= 120px visible
      expect(half.bottomInsetPx).toBeGreaterThan(sheetHeightForSnap('half', stageH));
      expect(stageH - 24 - half.bottomInsetPx).toBeGreaterThanOrEqual(120);
    }
  });

  it('clamps full snap inset without going negative and marks shouldFit false so zoom stays stable', () => {
    for (const stageH of [416, 515, 692, 872]) {
      const full = computeTripMapBoundsPadding({
        isCompact: true,
        sheetSnap: 'full',
        stageHeightPx: stageH,
      });
      expect(full.shouldFit).toBe(false);
      expect(full.bottomInsetPx).toBe(stageH - 24 - 120);
      expect(stageH - 24 - full.bottomInsetPx).toBe(120);
    }
  });

  it('handles zero or very small stageHeightPx safely without negative or NaN values', () => {
    const zero = computeTripMapBoundsPadding({
      isCompact: true,
      sheetSnap: 'half',
      stageHeightPx: 0,
    });
    expect(zero.paddingBottomRight).toEqual([35, 35]);
    expect(zero.shouldFit).toBe(true);

    const tiny = computeTripMapBoundsPadding({
      isCompact: true,
      sheetSnap: 'half',
      stageHeightPx: 180,
    });
    expect(tiny.bottomInsetPx).toBe(36);
    expect(tiny.paddingBottomRight).toEqual([24, 36]);
  });
});
