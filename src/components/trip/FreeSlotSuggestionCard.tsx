import { Clock, Plus, RefreshCw } from 'lucide-react';
import type { FreeSlotSuggestion } from '../../utils/freeTimeSuggestions';
import { formatDuration } from '../../utils/formatters';

export interface FreeSlotSuggestionCardProps {
  suggestion: FreeSlotSuggestion;
  canSwap: boolean;
  onAdd: (suggestion: FreeSlotSuggestion) => void;
  onSwap: (slotId: string) => void;
  slotId: string;
}

/** Pre-filled inline suggestion card shown inside an eligible Ooty free-time block. */
export default function FreeSlotSuggestionCard({
  suggestion,
  canSwap,
  onAdd,
  onSwap,
  slotId,
}: FreeSlotSuggestionCardProps) {
  const headingId = `suggestion-name-${slotId}`;

  return (
    <div
      data-free-suggestion-card={suggestion.attractionId}
      className="mt-3 rounded-xl border border-dashed border-border-strong bg-white p-3 space-y-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-surface-sage border border-border px-2 py-0.5 type-label font-semibold text-ink">
          Suggested
        </span>
        <h3 id={headingId} className="type-secondary font-semibold text-ink">
          {suggestion.name}
        </h3>
      </div>

      <p className="type-label text-muted leading-snug">{suggestion.roleSummary}</p>

      <div className="space-y-0.5 type-label text-muted leading-relaxed">
        <p className="text-ink">
          <Clock
            className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-ink"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="type-num font-semibold">{formatDuration(suggestion.durationMinutes)}</span>{' '}
          <span aria-hidden="true">·</span> {suggestion.breakdownText}
        </p>
        <p>{suggestion.hoursText}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          aria-describedby={headingId}
          onClick={() => onAdd(suggestion)}
          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-brand-strong hover:bg-brand-strong-hover text-white px-3.5 py-2 type-label font-semibold transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>Add to Day {suggestion.day}</span>
        </button>

        {canSwap && (
          <button
            type="button"
            aria-describedby={headingId}
            onClick={() => onSwap(slotId)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface-peach hover:bg-surface-peach-strong px-3 py-2 type-label font-semibold text-ink transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Swap</span>
          </button>
        )}
      </div>
    </div>
  );
}
