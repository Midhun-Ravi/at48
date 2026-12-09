import {
  ArrowLeftRight,
  CircleCheck,
  CircleX,
  Pencil,
  TriangleAlert,
} from 'lucide-react';
import type { FeasibilityResult } from '../../types';
import { formatDuration } from '../../utils/formatters';
import Badge from '../ui/Badge';
import TactileButton from '../ui/TactileButton';

export interface TripVerdictBannerProps {
  result: FeasibilityResult;
  returnDeadlineDateTime: string;
  isComfortable: boolean;
  isTight: boolean;
  hasBlocker: boolean;
  activeBlockersCount: number;
  firstBlockerMessage?: string;
  isGuestView: boolean;
  onOpenMoveModal: () => void;
  onReview: () => void;
  onEditOwnCopy: () => void;
}

/** Sticky deterministic feasibility status banner and optional guest preview prompt. */
export default function TripVerdictBanner({
  result: r,
  returnDeadlineDateTime,
  isComfortable,
  isTight,
  hasBlocker,
  activeBlockersCount,
  firstBlockerMessage,
  isGuestView,
  onOpenMoveModal,
  onReview,
  onEditOwnCopy,
}: TripVerdictBannerProps) {
  return (
    <>
      {/* 2. Sticky Compact Feasibility Indicator */}
      <div className="sticky top-16 z-30 rounded-2xl border border-border bg-white/95 backdrop-blur-md p-3 sm:p-4 shadow-sm transition-all duration-200">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Grounded Feasibility Verdict & Return Margin */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-4">
            <Badge
              tone={isComfortable ? 'comfortable' : isTight ? 'tight' : 'blocker'}
              size="md"
              className="font-black"
              icon={
                isComfortable ? (
                  <CircleCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                ) : isTight ? (
                  <TriangleAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <CircleX className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                )
              }
            >
              {isComfortable ? 'Comfortable' : isTight ? 'Tight Schedule' : 'Not Recommended'}
            </Badge>

            {/* Return Margin Pill */}
            <div className="flex items-center gap-1.5 text-xs sm:text-sm">
              <span className="text-muted font-medium hidden sm:inline">Return Margin:</span>
              <strong
                className={`font-black ${
                  r.returnDeadlineMarginMinutes >= 60
                    ? 'text-verdict-comfortable'
                    : r.returnDeadlineMarginMinutes >= 0
                    ? 'text-verdict-tight'
                    : 'text-verdict-blocker'
                }`}
              >
                {r.returnDeadlineMarginMinutes >= 0
                  ? `+${formatDuration(r.returnDeadlineMarginMinutes)} margin`
                  : `−${formatDuration(Math.abs(r.returnDeadlineMarginMinutes))} projected late`}
              </strong>
            </div>

            {/* Home arrival & deadline reminder */}
            <span className="text-xs text-muted hidden md:inline">
              (Arrive ~{r.homeArrivalTime.slice(11, 16)} IST · Deadline {returnDeadlineDateTime.slice(11, 16)})
            </span>

            {hasBlocker && (
              <span className="rounded-full bg-verdict-blocker-bg text-verdict-blocker border border-verdict-blocker-border px-2.5 py-0.5 text-xs font-bold animate-pulse">
                {activeBlockersCount} Blocker Violation
              </span>
            )}
          </div>

          {/* Right: Make Fit Button & Review Action */}
          <div className="flex items-center gap-2">
            <TactileButton
              variant="secondary"
              size="sm"
              disabled={isGuestView}
              onClick={onOpenMoveModal}
              leftIcon={<ArrowLeftRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
              className="!px-3 !py-1 text-xs font-bold"
            >
              Move Activity / Make Fit
            </TactileButton>

            <TactileButton
              variant="primary"
              size="sm"
              onClick={onReview}
              className="!px-3 !py-1 text-xs font-bold hidden sm:inline-flex"
            >
              Review & Share →
            </TactileButton>
          </div>
        </div>

        {/* Subtitle / Advisory text if tight or blocker exists */}
        {!isComfortable && (
          <p className="text-xs leading-relaxed text-muted mt-1.5 pt-1.5 border-t border-border font-medium">
            <TriangleAlert className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-verdict-tight" strokeWidth={1.75} aria-hidden="true" />
            {hasBlocker
              ? `Schedule conflict: ${firstBlockerMessage || 'Operating window or transfer exceeded.'} Click "Move Activity / Make Fit" to resolve.`
              : `Return buffer is tight (+${r.returnDeadlineMarginMinutes}m). Highway traffic or prolonged stops risk missing the return deadline.`}
          </p>
        )}
      </div>

      {isGuestView && (
        <div role="status" className="rounded-xl border border-border bg-surface-peach p-3 text-sm text-ink space-y-2">
          <p className="font-semibold">Shared trip preview · Editing is disabled for this invitation.</p>
          <p>Want to change the plan? Make an editable copy. Your changes won't affect the original trip.</p>
          <div className="flex flex-wrap gap-2">
            <TactileButton
              variant="primary"
              size="sm"
              leftIcon={<Pencil className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
              onClick={onEditOwnCopy}
            >
              Edit My Own Copy
            </TactileButton>
            <TactileButton variant="secondary" size="sm" onClick={onReview}>Review & RSVP →</TactileButton>
          </div>
        </div>
      )}
    </>
  );
}
