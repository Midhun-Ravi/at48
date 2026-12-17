export type SheetSnap = 'peek' | 'half' | 'full';

export const SHEET_SNAP_ORDER: readonly SheetSnap[] = ['peek', 'half', 'full'];

/** Compute target sheet height in px for a snap within a mobile stage of stageHeightPx. */
export function sheetHeightForSnap(snap: SheetSnap, stageHeightPx: number): number {
  const safeStage = Math.max(0, stageHeightPx);
  if (snap === 'peek') {
    return Math.min(148, Math.round(safeStage * 0.28));
  }
  if (snap === 'half') {
    return Math.round(safeStage * 0.5);
  }
  return Math.round(safeStage * 0.92);
}

/** Advance or step a snap point cleanly for keyboard/click controls. */
export function nextSnap(
  current: SheetSnap,
  direction: 'up' | 'down' | 'cycle' = 'cycle'
): SheetSnap {
  const idx = SHEET_SNAP_ORDER.indexOf(current);
  const safeIdx = idx === -1 ? 1 : idx;

  if (direction === 'up') {
    return SHEET_SNAP_ORDER[Math.min(SHEET_SNAP_ORDER.length - 1, safeIdx + 1)];
  }
  if (direction === 'down') {
    return SHEET_SNAP_ORDER[Math.max(0, safeIdx - 1)];
  }
  return SHEET_SNAP_ORDER[(safeIdx + 1) % SHEET_SNAP_ORDER.length];
}

/** Resolve the nearest snap point from a live dragged pixel height and optional pointer delta. */
export function snapFromHeight(
  heightPx: number,
  stageHeightPx: number,
  dragDeltaY = 0
): SheetSnap {
  const peekPx = sheetHeightForSnap('peek', stageHeightPx);
  const halfPx = sheetHeightForSnap('half', stageHeightPx);
  const fullPx = sheetHeightForSnap('full', stageHeightPx);

  // Subtle directional flick bias when user clearly swiped >= 48px
  if (dragDeltaY <= -48 && heightPx > peekPx) {
    return heightPx >= halfPx ? 'full' : 'half';
  }
  if (dragDeltaY >= 48 && heightPx < fullPx) {
    return heightPx <= halfPx ? 'peek' : 'half';
  }

  const snaps: Array<{ snap: SheetSnap; px: number }> = [
    { snap: 'peek', px: peekPx },
    { snap: 'half', px: halfPx },
    { snap: 'full', px: fullPx },
  ];

  let best = snaps[0];
  let bestDist = Math.abs(heightPx - best.px);
  for (let i = 1; i < snaps.length; i++) {
    const dist = Math.abs(heightPx - snaps[i].px);
    if (dist < bestDist) {
      best = snaps[i];
      bestDist = dist;
    }
  }
  return best.snap;
}
