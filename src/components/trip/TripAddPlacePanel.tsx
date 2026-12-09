import type { FormEvent } from 'react';
import { X } from 'lucide-react';
import TactileButton from '../ui/TactileButton';

export interface TripAddPlacePanelProps {
  currentActiveDay: number;
  customPlaceName: string;
  setCustomPlaceName: (name: string) => void;
  customPlaceCategory: 'sightseeing' | 'food' | 'nature' | 'relaxation';
  setCustomPlaceCategory: (cat: 'sightseeing' | 'food' | 'nature' | 'relaxation') => void;
  customPlaceDuration: number;
  setCustomPlaceDuration: (mins: number) => void;
  customPlaceTransfer: number;
  setCustomPlaceTransfer: (mins: number) => void;
  onSubmit: (e: FormEvent) => void;
  onClose: () => void;
}

/** Form panel for adding a custom stop or personal spot to the active day. */
export default function TripAddPlacePanel({
  currentActiveDay,
  customPlaceName,
  setCustomPlaceName,
  customPlaceCategory,
  setCustomPlaceCategory,
  customPlaceDuration,
  setCustomPlaceDuration,
  customPlaceTransfer,
  setCustomPlaceTransfer,
  onSubmit,
  onClose,
}: TripAddPlacePanelProps) {
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-white p-4 sm:p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-border pb-2">
        <div>
          <h3 className="text-sm font-black text-ink">Add Place to Day {currentActiveDay}</h3>
          <p className="text-xs leading-relaxed text-muted">
            Add a custom spot or personal stop with duration and planning transfer allowance.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="relative flex items-center gap-1 text-xs font-bold text-muted hover:text-brand-strong cursor-pointer after:content-[''] after:absolute after:-inset-y-2.5 after:-inset-x-1 after:min-h-[44px] after:min-w-[44px]"
        >
          <X className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-3.5 text-xs">
        <div>
          <label className="block text-xs font-bold text-muted mb-1">Place / Activity Name</label>
          <input
            type="text"
            value={customPlaceName}
            onChange={e => setCustomPlaceName(e.target.value)}
            placeholder="e.g. Silk Store or Cafe"
            required
            className="w-full rounded-xl border border-border-strong bg-surface-peach p-2.5 text-xs text-ink focus:border-brand-strong focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-muted mb-1">Category</label>
            <select
              value={customPlaceCategory}
              onChange={e => setCustomPlaceCategory(e.target.value as 'sightseeing' | 'food' | 'nature' | 'relaxation')}
              className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink"
            >
              <option value="sightseeing">Attraction / Culture</option>
              <option value="food">Food & Beverage</option>
              <option value="nature">Nature / Viewpoint</option>
              <option value="relaxation">Rest & Relaxation</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-muted mb-1">Visit Duration</label>
            <select
              value={customPlaceDuration}
              onChange={e => setCustomPlaceDuration(Number(e.target.value))}
              className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink"
            >
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
              <option value={90}>90 minutes</option>
              <option value={120}>2 hours</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-muted mb-1">Transfer Allowance</label>
            <select
              value={customPlaceTransfer}
              onChange={e => setCustomPlaceTransfer(Number(e.target.value))}
              className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink"
            >
              <option value={10}>+10 min transfer</option>
              <option value={15}>+15 min transfer</option>
              <option value={30}>+30 min transfer</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <TactileButton
            variant="secondary"
            size="sm"
            touchTarget="compact-44"
            onClick={onClose}
          >
            Cancel
          </TactileButton>
          <TactileButton
            variant="primary"
            size="sm"
            touchTarget="compact-44"
            type="submit"
          >
            + Add to Day {currentActiveDay}
          </TactileButton>
        </div>
      </form>
    </div>
  );
}
