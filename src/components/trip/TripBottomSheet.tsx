import { useId, useRef, useState, type ReactNode } from 'react';
import { nextSnap, sheetHeightForSnap, snapFromHeight, type SheetSnap } from './tripSheetGeometry';

interface TripBottomSheetProps {
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
  stageRef: React.RefObject<HTMLDivElement | null>;
  summaryLabel: string;
  onDraggingChange?: (draggingHeightPx: number | null) => void;
  children: ReactNode;
}

const SNAP_NAMES: Record<SheetSnap, string> = {
  peek: 'Map view',
  half: 'Split view',
  full: 'Full list',
};

/**
 * Mobile draggable bottom sheet (peek / half / full) that seamlessly renders
 * as the static left column on desktop (lg:). Single DOM tree preserves focus order
 * (handle -> list -> map controls) and prevents inner scroll vs map pan conflicts.
 */
export default function TripBottomSheet({
  snap,
  onSnapChange,
  stageRef,
  summaryLabel,
  onDraggingChange,
  children,
}: TripBottomSheetProps) {
  const panelId = useId();
  const [dragHeightPx, setDragHeightPx] = useState<number | null>(null);
  const justDraggedRef = useRef(false);
  const dragStateRef = useRef<{
    pointerId: number;
    startY: number;
    startHeightPx: number;
    stageHeightPx: number;
    currentHeightPx: number;
    lastDeltaY: number;
    moved: boolean;
  } | null>(null);

  const cssHeightExpr =
    dragHeightPx !== null
      ? `${dragHeightPx}px`
      : snap === 'peek'
      ? 'var(--trip-sheet-peek)'
      : snap === 'full'
      ? 'var(--trip-sheet-full)'
      : 'var(--trip-sheet-half)';

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const stageH = stageRef.current?.clientHeight || 500;
    const startH = dragHeightPx ?? sheetHeightForSnap(snap, stageH);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startHeightPx: startH,
      stageHeightPx: stageH,
      currentHeightPx: startH,
      lastDeltaY: 0,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const ds = dragStateRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const deltaY = e.clientY - ds.startY;
    if (!ds.moved && Math.abs(deltaY) < 4) return;
    ds.moved = true;
    ds.lastDeltaY = deltaY;

    const minH = sheetHeightForSnap('peek', ds.stageHeightPx);
    const maxH = sheetHeightForSnap('full', ds.stageHeightPx);
    const nextH = Math.max(minH, Math.min(maxH, Math.round(ds.startHeightPx - deltaY)));
    ds.currentHeightPx = nextH;
    setDragHeightPx(nextH);
    onDraggingChange?.(nextH);
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const ds = dragStateRef.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasMoved = ds.moved;
    const finalHeight = ds.currentHeightPx;
    const deltaY = ds.lastDeltaY;
    const stageH = ds.stageHeightPx;
    dragStateRef.current = null;
    setDragHeightPx(null);
    onDraggingChange?.(null);

    if (wasMoved) {
      justDraggedRef.current = true;
      onSnapChange(snapFromHeight(finalHeight, stageH, deltaY));
    }
  };

  const handleClick = () => {
    if (justDraggedRef.current) {
      justDraggedRef.current = false;
      return;
    }
    onSnapChange(nextSnap(snap, 'cycle'));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onSnapChange(nextSnap(snap, 'up'));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onSnapChange(nextSnap(snap, 'down'));
    }
  };

  return (
    <div
      data-trip-sheet
      data-sheet-snap={snap}
      style={{ '--trip-sheet-active-h': cssHeightExpr } as React.CSSProperties}
      className={`max-lg:absolute max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:flex max-lg:flex-col max-lg:h-[var(--trip-sheet-active-h)] max-lg:rounded-t-2xl max-lg:border-t max-lg:border-x max-lg:border-border-strong max-lg:bg-surface-card max-lg:shadow-xl max-lg:overflow-hidden lg:col-span-7 lg:min-w-0 lg:h-full lg:flex lg:flex-col ${
        dragHeightPx === null ? 'max-lg:transition-[height] max-lg:duration-200 max-lg:ease-out motion-reduce:transition-none' : ''
      }`}
    >
      {/* Mobile drag & keyboard snap handle */}
      <button
        type="button"
        data-sheet-handle
        aria-expanded={snap === 'full'}
        aria-controls={panelId}
        aria-label={`${SNAP_NAMES[snap]} · ${summaryLabel}. Sheet resize handle; activate or use ArrowUp and ArrowDown to resize`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className="lg:hidden w-full min-h-[44px] shrink-0 flex flex-col items-center justify-center gap-1 border-b border-border bg-white px-4 py-1.5 touch-none select-none cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-strong"
      >
        <span aria-hidden="true" className="h-1 w-10 rounded-full bg-border-strong" />
        <span className="type-label font-medium text-muted">
          {SNAP_NAMES[snap]} · {summaryLabel}
        </span>
      </button>

      {/* Scrollable sheet body (touch-pan-y + overscroll-contain avoids map-pan conflict) */}
      <div
        id={panelId}
        data-sheet-scroll
        className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y max-lg:px-3 max-lg:py-2.5 space-y-3.5 lg:space-y-5 lg:pr-1"
      >
        {children}
      </div>
    </div>
  );
}
