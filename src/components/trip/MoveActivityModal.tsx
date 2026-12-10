import type {
  evaluateActivityMove,
  getInsertionSlotsForDay,
  getMoveCandidates,
} from '../../engine/moveActivity';
import { formatDuration, formatTripTimeText } from '../../utils/formatters';
import Modal from '../ui/Modal';
import TactileButton from '../ui/TactileButton';

export interface MoveActivityModalProps {
  open: boolean;
  availableDays: number[];
  moveCandidates: ReturnType<typeof getMoveCandidates>;
  insertionSlots: ReturnType<typeof getInsertionSlotsForDay>;
  movePreview: ReturnType<typeof evaluateActivityMove> | null;
  selectedMoveActivityId: string;
  setSelectedMoveActivityId: (id: string) => void;
  moveTargetDay: number;
  setMoveTargetDay: (day: number) => void;
  moveTargetPosition: number;
  setMoveTargetPosition: (pos: number) => void;
  onClose: () => void;
  onConfirm: () => void;
}

/** Modal for moving a stop across days with live engine feasibility preview. */
export default function MoveActivityModal({
  open,
  availableDays,
  moveCandidates,
  insertionSlots,
  movePreview,
  selectedMoveActivityId,
  setSelectedMoveActivityId,
  moveTargetDay,
  setMoveTargetDay,
  moveTargetPosition,
  setMoveTargetPosition,
  onClose,
  onConfirm,
}: MoveActivityModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Make This Trip Fit · Schedule Adjustment"
      title="Move an Activity Between Days"
      closeLabel="Close move activity dialog"
      maxWidth="2xl"
      initialFocus="cancel"
      footer={
        <div className="flex justify-end gap-2">
          <TactileButton
            variant="secondary"
            size="sm"
            onClick={onClose}
          >
            Cancel
          </TactileButton>
          <TactileButton
            variant="primary"
            size="sm"
            disabled={!movePreview || !movePreview.isValid}
            onClick={onConfirm}
          >
            Confirm & Apply Move →
          </TactileButton>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        <p className="text-xs leading-relaxed text-muted -mt-1">
          Simulate proposed activity insertion against opening hours, transfers, and your return deadline.
        </p>
        {/* Activity Selection */}
        <div>
          <label className="block type-label font-semibold text-muted mb-1.5 uppercase tracking-wider">
            1. Choose Activity to Move
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {moveCandidates.map(cand => (
              <button
                key={cand.activityId}
                type="button"
                onClick={() => setSelectedMoveActivityId(cand.activityId)}
                className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                  selectedMoveActivityId === cand.activityId
                    ? 'border-brand bg-surface-peach ring-1 ring-brand'
                    : 'border-border bg-white hover:bg-surface-peach/60'
                }`}
              >
                <strong className="font-semibold text-ink block">{cand.name}</strong>
                <span className="text-xs text-muted block mt-0.5">
                  Currently: Day {cand.currentDay} ({formatDuration(cand.durationMinutes)} duration)
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Target Day Selection */}
        <div>
          <label className="block type-label font-semibold text-muted mb-1.5 uppercase tracking-wider">
            2. Target Day
          </label>
          <div className="flex gap-2">
            {availableDays.map(dNum => (
              <button
                key={dNum}
                type="button"
                onClick={() => {
                  setMoveTargetDay(dNum);
                  setMoveTargetPosition(0);
                }}
                className={`min-h-[44px] flex-1 rounded-xl py-2 px-3 type-label font-semibold cursor-pointer transition-all ${
                  moveTargetDay === dNum
                    ? 'bg-brand-strong text-white shadow-xs'
                    : 'bg-surface-peach text-muted border border-border hover:text-ink'
                }`}
              >
                Day {dNum}
              </button>
            ))}
          </div>
        </div>

        {/* Insertion Position */}
        <div>
          <label className="block type-label font-semibold text-muted mb-1.5 uppercase tracking-wider">
            3. Insertion Position in Day {moveTargetDay}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {insertionSlots.map(slot => (
              <button
                key={slot.position}
                type="button"
                onClick={() => setMoveTargetPosition(slot.position)}
                className={`min-h-[44px] rounded-xl border p-2.5 text-center type-label font-semibold transition-all cursor-pointer ${
                  moveTargetPosition === slot.position
                    ? 'border-brand bg-surface-peach text-brand-strong ring-1 ring-brand'
                    : 'border-border-strong bg-white text-muted hover:bg-surface-peach'
                }`}
              >
                {formatTripTimeText(slot.label)}
              </button>
            ))}
          </div>
        </div>

        {/* Live Before / After Preview */}
        {movePreview && (
          <div className="rounded-xl border border-border bg-surface-peach p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-ink">Engine Feasibility Verdict:</span>
              <span
                className={`rounded-md px-2 py-0.5 type-label font-semibold ${
                  movePreview.isValid
                    ? 'bg-verdict-comfortable-bg text-verdict-comfortable'
                    : 'bg-verdict-blocker-bg text-verdict-blocker'
                }`}
              >
                {movePreview.resolutionLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-white p-2.5 rounded-lg border border-border">
                <span className="text-muted block text-xs">Previous Home Arrival:</span>
                <strong>{formatTripTimeText(movePreview.before.homeArrival)}</strong>
                <span className="text-muted block mt-0.5">
                  {movePreview.before.returnMarginMinutes >= 0
                    ? `${formatDuration(movePreview.before.returnMarginMinutes)} spare`
                    : `${formatDuration(Math.abs(movePreview.before.returnMarginMinutes))} past your return time`}
                </span>
              </div>

              <div className="bg-white p-2.5 rounded-lg border border-border">
                <span className="text-muted block text-xs">Proposed Home Arrival:</span>
                <strong>{formatTripTimeText(movePreview.after.homeArrival)}</strong>
                <span className="text-brand-strong block mt-0.5 font-semibold">
                  {movePreview.after.returnMarginMinutes >= 0
                    ? `${formatDuration(movePreview.after.returnMarginMinutes)} spare`
                    : `${formatDuration(Math.abs(movePreview.after.returnMarginMinutes))} past your return time`}
                </span>
              </div>
            </div>

            {(movePreview.validationError || movePreview.deltas.newConflicts.length > 0) && (
              <div className="rounded-lg bg-verdict-blocker-bg border border-verdict-blocker-border p-2 text-xs leading-relaxed text-verdict-blocker space-y-0.5">
                {movePreview.validationError && <div>• {formatTripTimeText(movePreview.validationError)}</div>}
                {movePreview.deltas.newConflicts.map((c, idx) => (
                  <div key={idx}>• {formatTripTimeText(c)}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
