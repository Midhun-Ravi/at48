import type { TimetableEntry } from '../../types';
import type {
  evaluateTransferAdjustment,
  getTransferDetails,
} from '../../engine/timelineEditing';
import { formatDuration, formatTimeRange12h } from '../../utils/formatters';
import Modal from '../ui/Modal';
import TactileButton from '../ui/TactileButton';

export interface TransferAdjustmentModalProps {
  open: boolean;
  selectedTransferEntry: TimetableEntry | null;
  transferDetails: ReturnType<typeof getTransferDetails> | null;
  transferMinutesInput: number;
  setTransferMinutesInput: (mins: number) => void;
  transferPreview: ReturnType<typeof evaluateTransferAdjustment> | null;
  onClose: () => void;
  onConfirm: () => void;
}

/** Modal for reviewing and adjusting local transfer planning allowances between stops. */
export default function TransferAdjustmentModal({
  open,
  selectedTransferEntry,
  transferDetails,
  transferMinutesInput,
  setTransferMinutesInput,
  transferPreview,
  onClose,
  onConfirm,
}: TransferAdjustmentModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Transfer Planning Allowance"
      title="Review & Adjust Transfer"
      closeLabel="Close dialog"
      maxWidth="md"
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
            disabled={!transferPreview || !transferPreview.isValid}
            onClick={onConfirm}
          >
            Apply Allowance →
          </TactileButton>
        </div>
      }
    >
      {selectedTransferEntry && (
        <div className="space-y-3 text-xs">
          <div className="rounded-xl bg-surface-peach p-3 border border-border">
            <strong className="block text-ink">{selectedTransferEntry.label}</strong>
            <span className="text-xs text-muted">
              Baseline time: {transferDetails?.currentDurationMinutes ?? 30}m ({formatTimeRange12h(selectedTransferEntry.startTime, selectedTransferEntry.endTime)})
            </span>
          </div>

          <div>
            <label className="block type-label font-semibold text-muted mb-1">
              Custom Planning Allowance (Minutes)
            </label>
            <div className="flex items-center gap-2">
              {[15, 20, 30, 45, 60].map(mins => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setTransferMinutesInput(mins)}
                  className={`min-h-[44px] min-w-[44px] flex-1 rounded-xl py-2 type-label font-semibold transition-all cursor-pointer ${
                    transferMinutesInput === mins
                      ? 'bg-brand-strong text-white shadow-2xs'
                      : 'bg-surface-peach text-muted border border-border'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>

          {transferPreview && (
            <div className="rounded-xl border border-border bg-surface-peach p-3 text-xs flex justify-between items-center">
              <span>Simulated Return Spare:</span>
              <strong className="text-ink">
                {transferPreview.after.returnMarginMinutes >= 0
                  ? `${formatDuration(transferPreview.after.returnMarginMinutes)} spare`
                  : `${formatDuration(Math.abs(transferPreview.after.returnMarginMinutes))} past your return time`}
              </strong>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
