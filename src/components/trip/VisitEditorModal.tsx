import { TriangleAlert } from 'lucide-react';
import type { Destination } from '../../types';
import { findOotyAttractionById, findOotyAttractionByName } from '../../data/ootyData';
import type { VisitSchedulingPreview } from '../../engine/timelineEditing';
import {
  evaluateOotyHoursWarning,
  getOotyEntryHoursAssessment,
  parseClockMinutes,
} from '../../utils/ootyHoursWarnings';
import {
  formatDuration,
  formatTimeRange12h,
  formatTripTimeText,
} from '../../utils/formatters';
import Modal from '../ui/Modal';
import TactileButton from '../ui/TactileButton';

export interface VisitEditorModalProps {
  open: boolean;
  editorMode: 'schedule_free' | 'edit_visit';
  dest: Destination;
  selectedFreeWindowInfo: { start: string; end: string; mins: number } | null;
  editorActivityType: 'curated' | 'custom' | 'buffer';
  setEditorActivityType: (type: 'curated' | 'custom' | 'buffer') => void;
  editorActivityId: string;
  setEditorActivityId: (id: string) => void;
  editorName: string;
  setEditorName: (name: string) => void;
  editorVisitStartTime: string;
  setEditorVisitStartTime: (time: string) => void;
  editorDurationMinutes: number;
  setEditorDurationMinutes: (mins: number) => void;
  editorTransferMinutes: number;
  setEditorTransferMinutes: (mins: number) => void;
  visitSchedulingPreview: VisitSchedulingPreview | null;
  onClose: () => void;
  onConfirm: () => void;
}

/** Modal for scheduling into a free time slot or editing an existing stop's timing. */
export default function VisitEditorModal({
  open,
  editorMode,
  dest,
  selectedFreeWindowInfo,
  editorActivityType,
  setEditorActivityType,
  editorActivityId,
  setEditorActivityId,
  editorName,
  setEditorName,
  editorVisitStartTime,
  setEditorVisitStartTime,
  editorDurationMinutes,
  setEditorDurationMinutes,
  editorTransferMinutes,
  setEditorTransferMinutes,
  visitSchedulingPreview,
  onClose,
  onConfirm,
}: VisitEditorModalProps) {
  const ootyModalAttr =
    dest.id === 'ooty' && editorActivityType !== 'buffer'
      ? editorActivityType === 'curated'
        ? findOotyAttractionById(editorActivityId)
        : findOotyAttractionByName(editorName)
      : undefined;

  const ootyModalAssessment = (() => {
    if (!ootyModalAttr) return undefined;
    if (visitSchedulingPreview?.details.visitStartTime && visitSchedulingPreview.details.visitEndTime) {
      return getOotyEntryHoursAssessment(
        ootyModalAttr,
        visitSchedulingPreview.details.visitStartTime,
        visitSchedulingPreview.details.visitEndTime
      );
    }
    const startMin = parseClockMinutes(editorVisitStartTime);
    if (startMin === null) return undefined;
    const totalEndMin = startMin + editorDurationMinutes;
    const endHH = String(Math.floor(totalEndMin / 60) % 24).padStart(2, '0');
    const endMM = String(totalEndMin % 60).padStart(2, '0');
    return evaluateOotyHoursWarning(ootyModalAttr, editorVisitStartTime, `${endHH}:${endMM}`, 1);
  })();

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={editorMode === 'edit_visit' ? 'Edit Scheduled Stop' : 'Use Free Time Window'}
      title={editorMode === 'edit_visit' ? 'Adjust Stop Timing' : 'Schedule Activity or Buffer'}
      closeLabel="Close dialog"
      maxWidth="lg"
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
            disabled={!visitSchedulingPreview || !visitSchedulingPreview.isValid}
            onClick={onConfirm}
          >
            Confirm & Apply →
          </TactileButton>
        </div>
      }
    >
      <div className="space-y-3.5 text-xs">
        {/* Free Window Info */}
        {selectedFreeWindowInfo && (
          <div className="rounded-xl bg-surface-peach p-3 border border-border text-xs text-ink flex justify-between items-center">
            <span>Selected Free Window:</span>
            <strong>{formatTimeRange12h(selectedFreeWindowInfo.start, selectedFreeWindowInfo.end)} ({formatDuration(selectedFreeWindowInfo.mins)} available)</strong>
          </div>
        )}

        {/* Activity Type Selector */}
        <div>
          <label className="block type-label font-semibold text-muted mb-1">Type</label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setEditorActivityType('custom')}
              className={`min-h-[44px] rounded-xl py-2 px-2 text-center font-semibold type-label cursor-pointer ${
                editorActivityType === 'custom'
                  ? 'bg-brand-strong text-white shadow-2xs'
                  : 'bg-surface-peach text-muted border border-border'
              }`}
            >
              Custom Spot
            </button>
            <button
              type="button"
              onClick={() => setEditorActivityType('curated')}
              className={`min-h-[44px] rounded-xl py-2 px-2 text-center font-semibold type-label cursor-pointer ${
                editorActivityType === 'curated'
                  ? 'bg-brand-strong text-white shadow-2xs'
                  : 'bg-surface-peach text-muted border border-border'
              }`}
            >
              Curated Spot
            </button>
            <button
              type="button"
              onClick={() => setEditorActivityType('buffer')}
              className={`min-h-[44px] rounded-xl py-2 px-2 text-center font-semibold type-label cursor-pointer ${
                editorActivityType === 'buffer'
                  ? 'bg-brand-strong text-white shadow-2xs'
                  : 'bg-surface-peach text-muted border border-border'
              }`}
            >
              Rest Buffer
            </button>
          </div>
        </div>

        {/* Name or Selection */}
        {editorActivityType === 'curated' ? (
          <div>
            <label htmlFor="schedule-editor-curated-stop" className="block type-label font-semibold text-muted mb-1">Select Curated Stop</label>
            <select
              id="schedule-editor-curated-stop"
              value={editorActivityId}
              onChange={e => setEditorActivityId(e.target.value)}
              className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink"
            >
              {dest.activities.map(a => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatTimeRange12h(a.openTime, a.closeTime)})
                </option>
              ))}
            </select>
            {ootyModalAttr && !ootyModalAssessment?.embedsFullHoursText && (
              <p className="mt-1.5 type-label text-muted">{ootyModalAttr.hours.displayText}</p>
            )}
          </div>
        ) : editorActivityType === 'custom' ? (
          <div>
            <label htmlFor="schedule-editor-custom-name" className="block type-label font-semibold text-muted mb-1">Place Name</label>
            <input
              id="schedule-editor-custom-name"
              type="text"
              value={editorName}
              onChange={e => setEditorName(e.target.value)}
              placeholder="e.g. Silk Store or Cafe"
              className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink focus:border-brand-strong focus:bg-white"
            />
            {ootyModalAttr && (
              <div className="mt-1.5 space-y-0.5 type-label text-muted">
                {!ootyModalAssessment?.embedsFullHoursText && (
                  <p>{ootyModalAttr.hours.displayText}</p>
                )}
                <p>{ootyModalAttr.fee.displayText}</p>
              </div>
            )}
          </div>
        ) : null}

        {/* Start Time & Duration */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="schedule-editor-start-time" className="block type-label font-semibold text-muted mb-1">Visit Start Time</label>
            <input
              id="schedule-editor-start-time"
              type="time"
              value={editorVisitStartTime}
              onChange={e => setEditorVisitStartTime(e.target.value)}
              className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 type-label type-num text-ink font-semibold focus:border-brand-strong"
            />
          </div>

          <div>
            <label htmlFor="schedule-editor-duration" className="block type-label font-semibold text-muted mb-1">Visit Duration (Minutes)</label>
            <select
              id="schedule-editor-duration"
              value={editorDurationMinutes}
              onChange={e => setEditorDurationMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 type-label type-num text-ink font-semibold"
            >
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
              <option value={90}>90 minutes</option>
              <option value={120}>2 hours</option>
            </select>
          </div>
        </div>

        {/* Transfer Planning Allowance */}
        {editorActivityType !== 'buffer' && (
          <div>
            <label htmlFor="schedule-editor-transfer" className="block type-label font-semibold text-muted mb-1">Transfer Planning Allowance</label>
            <select
              id="schedule-editor-transfer"
              value={editorTransferMinutes}
              onChange={e => setEditorTransferMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink"
            >
              <option value={10}>10 minutes</option>
              <option value={15}>15 minutes (Standard)</option>
              <option value={20}>20 minutes</option>
              <option value={30}>30 minutes</option>
            </select>
          </div>
        )}

        {/* Feasibility Simulation Preview */}
        {visitSchedulingPreview && (
          <div className="rounded-xl border border-border bg-surface-peach p-3 space-y-1.5 text-xs">
            <div className="flex justify-between items-center">
              <span className="font-semibold text-ink">Engine Feasibility:</span>
              <span
                className={`rounded px-1.5 py-0.2 font-semibold ${
                  visitSchedulingPreview.isValid
                    ? 'bg-verdict-comfortable-bg text-verdict-comfortable'
                    : 'bg-verdict-blocker-bg text-verdict-blocker'
                }`}
              >
                {visitSchedulingPreview.isValid ? 'Fits Schedule' : 'Schedule Conflict'}
              </span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Proposed Return Spare:</span>
              <strong className="text-ink">
                {visitSchedulingPreview.after.returnMarginMinutes >= 0
                  ? `${formatDuration(visitSchedulingPreview.after.returnMarginMinutes)} spare`
                  : `${formatDuration(Math.abs(visitSchedulingPreview.after.returnMarginMinutes))} past your return time`}
              </strong>
            </div>
            {visitSchedulingPreview.validationError && (
              <div className="text-verdict-blocker font-medium">
                • {formatTripTimeText(visitSchedulingPreview.validationError)}
              </div>
            )}
            {ootyModalAssessment?.notices.map(notice => (
              <div
                key={`${notice.code}-${notice.severity}`}
                className={
                  notice.severity === 'warning'
                    ? 'text-verdict-tight font-semibold'
                    : 'text-muted'
                }
              >
                {notice.severity === 'warning' && (
                  <TriangleAlert
                    className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
                {notice.text}
              </div>
            ))}
          </div>
        )}
        {!visitSchedulingPreview && ootyModalAssessment && ootyModalAssessment.notices.length > 0 && (
          <div className="space-y-1 type-label">
            {ootyModalAssessment.notices.map(notice => (
              <p
                key={`${notice.code}-${notice.severity}`}
                className={
                  notice.severity === 'warning'
                    ? 'text-verdict-tight font-semibold'
                    : 'text-muted'
                }
              >
                {notice.severity === 'warning' && (
                  <TriangleAlert
                    className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
                {notice.text}
              </p>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
