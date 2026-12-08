import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export type ModalMaxWidth = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  eyebrow?: React.ReactNode;
  maxWidth?: ModalMaxWidth;
  footer?: React.ReactNode;
  headerHero?: React.ReactNode;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  initialFocus?: 'first' | 'cancel';
  bodyClassName?: string;
  panelClassName?: string;
  backdropClassName?: string;
  closeLabel: string;
  children: React.ReactNode;
}

const MAX_WIDTH_CLASSES: Record<ModalMaxWidth, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** Query visible keyboard-focusable elements inside a dialog panel. */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter(el => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (el.hasAttribute('disabled')) return false;
    return el.getClientRects().length > 0;
  });
}

/** Pure helper returning the next element to focus when pressing Tab / Shift+Tab inside a modal. */
export function getNextTrapElement<T>(
  focusables: readonly T[],
  active: T | null,
  shiftKey: boolean,
): T | null {
  if (focusables.length === 0) return null;
  const currentIndex = active === null ? -1 : focusables.indexOf(active);
  if (currentIndex === -1) {
    return shiftKey ? focusables[focusables.length - 1] : focusables[0];
  }
  if (shiftKey) {
    return currentIndex === 0 ? focusables[focusables.length - 1] : focusables[currentIndex - 1];
  }
  return currentIndex === focusables.length - 1 ? focusables[0] : focusables[currentIndex + 1];
}

/** Pure helper selecting the preferred initial focus element (Cancel/Close fallback when requested). */
export function selectInitialFocusIndex(
  labels: readonly string[],
  mode: 'first' | 'cancel' = 'first',
): number {
  if (labels.length === 0) return -1;
  if (mode === 'cancel') {
    const cancelIdx = labels.findIndex(label =>
      /^(?:cancel|keep|go back|back|dismiss)\b/i.test(label.trim()),
    );
    if (cancelIdx >= 0) return cancelIdx;
  }
  return 0;
}

/** Pure helper determining when Modal body should become a keyboard-focusable region (scrollable AND zero focusable descendants). */
export function shouldMakeBodyScrollableRegion(
  scrollHeight: number,
  clientHeight: number,
  bodyFocusableCount: number,
): boolean {
  return scrollHeight > clientHeight + 1 && bodyFocusableCount === 0;
}

let activeModalStack: symbol[] = [];
let scrollLockCount = 0;
let savedOverflow = '';
let savedScrollY = 0;
let prevRootInert = false;

function acquireModalEnvironment(modalId: symbol) {
  if (typeof document === 'undefined') return;
  activeModalStack = [...activeModalStack, modalId];
  if (scrollLockCount === 0) {
    savedScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const root = document.getElementById('root');
    if (root) {
      prevRootInert = Boolean((root as HTMLElement & { inert?: boolean }).inert);
      root.setAttribute('inert', '');
      (root as HTMLElement & { inert?: boolean }).inert = true;
    }
  }
  scrollLockCount += 1;
}

function releaseModalEnvironment(modalId: symbol) {
  if (typeof document === 'undefined') return;
  activeModalStack = activeModalStack.filter(id => id !== modalId);
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount === 0) {
    document.body.style.overflow = savedOverflow;
    const root = document.getElementById('root');
    if (root) {
      if (prevRootInert) {
        root.setAttribute('inert', '');
        (root as HTMLElement & { inert?: boolean }).inert = true;
      } else {
        root.removeAttribute('inert');
        (root as HTMLElement & { inert?: boolean }).inert = false;
      }
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, savedScrollY);
    }
  }
}

/**
 * Accessible portal dialog with `inert` background isolation, focus trap,
 * Escape/backdrop dismissal, overscroll containment, scroll restoration, and sticky footer layout.
 */
export default function Modal({
  open,
  onClose,
  title,
  eyebrow,
  maxWidth = 'lg',
  footer,
  headerHero,
  initialFocusRef,
  initialFocus = 'first',
  bodyClassName = '',
  panelClassName = '',
  backdropClassName = '',
  closeLabel,
  children,
}: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const modalTokenRef = useRef<symbol>(Symbol('modal'));
  const [isBodyKeyboardScrollable, setIsBodyKeyboardScrollable] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      setIsBodyKeyboardScrollable(false);
      return;
    }
    const updateScrollable = () => {
      const el = bodyRef.current;
      if (!el) return;
      const focusableCount = getFocusableElements(el).length;
      const next = shouldMakeBodyScrollableRegion(el.scrollHeight, el.clientHeight, focusableCount);
      setIsBodyKeyboardScrollable(prev => (prev === next ? prev : next));
    };
    updateScrollable();
    const rafId = window.requestAnimationFrame(updateScrollable);
    window.addEventListener('resize', updateScrollable);
    const observer =
      typeof ResizeObserver !== 'undefined' && bodyRef.current
        ? new ResizeObserver(updateScrollable)
        : null;
    if (observer && bodyRef.current) observer.observe(bodyRef.current);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateScrollable);
      observer?.disconnect();
    };
  }, [open, children]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    const modalId = modalTokenRef.current;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    acquireModalEnvironment(modalId);

    // Move initial focus inside panel immediately upon mount so focus never drops to document.body
    const applyInitialFocus = () => {
      const panel = panelRef.current;
      if (!panel) return;
      if (initialFocusRef?.current && panel.contains(initialFocusRef.current)) {
        initialFocusRef.current.focus({ preventScroll: true });
        return;
      }
      const focusables = getFocusableElements(panel);
      const idx = selectInitialFocusIndex(
        focusables.map(el => el.getAttribute('aria-label') || el.textContent || ''),
        initialFocus,
      );
      if (idx >= 0 && focusables[idx]) {
        focusables[idx].focus({ preventScroll: true });
      } else {
        panel.focus({ preventScroll: true });
      }
    };
    applyInitialFocus();
    const focusTimer = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) {
        applyInitialFocus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle keyboard events when this instance is the topmost open modal
      if (activeModalStack[activeModalStack.length - 1] !== modalId) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = getFocusableElements(panel);
        if (focusables.length === 0) {
          e.preventDefault();
          panel.focus({ preventScroll: true });
          return;
        }
        const nextEl = getNextTrapElement(
          focusables,
          document.activeElement as HTMLElement | null,
          e.shiftKey,
        );
        if (nextEl) {
          e.preventDefault();
          nextEl.focus({ preventScroll: true });
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      releaseModalEnvironment(modalId);
      const toRestore = previousFocusRef.current;
      if (toRestore && typeof toRestore.focus === 'function' && toRestore.isConnected) {
        toRestore.focus({ preventScroll: true });
      }
    };
  }, [open, initialFocus, initialFocusRef]);

  if (!open || typeof document === 'undefined') return null;

  const dialog = (
    <div
      ref={backdropRef}
      onMouseDown={e => {
        if (e.target === backdropRef.current) {
          onCloseRef.current();
        }
      }}
      className={[
        'fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4',
        'animate-in fade-in duration-200 motion-reduce:animate-none motion-reduce:transition-none',
        backdropClassName,
      ].filter(Boolean).join(' ')}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={[
          'relative w-full rounded-2xl sm:rounded-3xl bg-white shadow-2xl border border-border',
          'max-h-[90dvh] flex flex-col overflow-hidden overscroll-contain focus:outline-none',
          MAX_WIDTH_CLASSES[maxWidth],
          panelClassName,
        ].filter(Boolean).join(' ')}
      >
        {headerHero ? (
          <div className="relative shrink-0">
            {headerHero}
            <h2 id={titleId} className="sr-only">
              {title}
            </h2>
            <button
              type="button"
              onClick={() => onCloseRef.current()}
              aria-label={closeLabel}
              className="group absolute top-2 right-2 z-20 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full cursor-pointer"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink shadow-md group-hover:bg-surface-peach transition-colors motion-reduce:transition-none">
                <X className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </span>
            </button>
          </div>
        ) : (
          <div className="shrink-0 flex items-start justify-between gap-3 border-b border-border px-5 pt-4 pb-3 sm:px-6 sm:pt-5">
            <div className="min-w-0">
              {eyebrow && (
                <div className="text-xs font-bold text-brand-strong uppercase tracking-wider">
                  {eyebrow}
                </div>
              )}
              <h2 id={titleId} className="text-lg sm:text-xl font-black text-ink">
                {title}
              </h2>
            </div>
            <button
              type="button"
              aria-label={closeLabel}
              onClick={() => onCloseRef.current()}
              className="group shrink-0 inline-flex min-h-[44px] min-w-[44px] -my-1.5 -mr-1.5 items-center justify-center cursor-pointer"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-peach text-ink group-hover:bg-surface-peach-strong font-black text-sm transition-colors motion-reduce:transition-none">
                <X className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </span>
            </button>
          </div>
        )}

        <div
          ref={bodyRef}
          role={isBodyKeyboardScrollable ? 'region' : undefined}
          aria-labelledby={isBodyKeyboardScrollable ? titleId : undefined}
          tabIndex={isBodyKeyboardScrollable ? 0 : undefined}
          className={[
            'flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6',
            isBodyKeyboardScrollable
              ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-strong'
              : '',
            bodyClassName,
          ].filter(Boolean).join(' ')}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-border bg-white px-5 py-3 sm:px-6 sm:py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
}
