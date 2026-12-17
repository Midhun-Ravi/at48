import { sheetHeightForSnap, type SheetSnap } from '../components/trip/tripSheetGeometry';

export interface TripMapBoundsPadding {
  paddingTopLeft: [number, number];
  paddingBottomRight: [number, number];
  shouldFit: boolean;
  bottomInsetPx: number;
}

/**
 * Compute Leaflet `fitBounds` padding so the full route corridor remains visible
 * above the active mobile bottom sheet (`peek` / `half`), while desktop (`>= lg`)
 * keeps uniform symmetric margins.
 */
export function computeTripMapBoundsPadding(options: {
  isCompact: boolean;
  sheetSnap: SheetSnap;
  stageHeightPx: number;
  clearancePx?: number;
  minVisibleHeightPx?: number;
}): TripMapBoundsPadding {
  const {
    isCompact,
    sheetSnap,
    stageHeightPx,
    clearancePx = 16,
    minVisibleHeightPx = 120,
  } = options;

  if (!isCompact || stageHeightPx <= 0) {
    return {
      paddingTopLeft: [35, 35],
      paddingBottomRight: [35, 35],
      shouldFit: true,
      bottomInsetPx: 35,
    };
  }

  const sidePad = 24;
  const topPad = 24;
  const maxBottom = Math.max(topPad, stageHeightPx - topPad - minVisibleHeightPx);
  const sheetHeight = sheetHeightForSnap(sheetSnap, stageHeightPx);
  const bottomInsetPx = Math.min(sheetHeight + clearancePx, maxBottom);

  return {
    paddingTopLeft: [sidePad, topPad],
    paddingBottomRight: [sidePad, bottomInsetPx],
    // At `full` (~92% covered), keep the prior zoom/center instead of refitting into the top sliver
    shouldFit: sheetSnap !== 'full',
    bottomInsetPx,
  };
}
