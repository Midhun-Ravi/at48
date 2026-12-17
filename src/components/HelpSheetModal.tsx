import { Compass, IndianRupee, Lock, Timer, Users } from 'lucide-react';
import { CANDIDATE_DESTINATIONS } from '../engine/recommendations';
import Modal from './ui/Modal';
import PhotoCredits from './PhotoCredits';

interface HelpSheetModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpSheetContent() {
  return (
    <div className="space-y-3 text-xs leading-relaxed text-muted">
      <div className="rounded-xl bg-surface-peach p-3 space-y-1">
        <h4 className="flex items-start gap-1.5 font-semibold text-ink">
          <Timer className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
          <span>Why are travel times longer than GPS navigation?</span>
        </h4>
        <p>
          Navigation apps show best-case driving times with no stops. @48 adds mandatory 20% highway contingency buffers, handles ghat climbs, and checks checkpoint curfews (such as Bandipur NH 766 21:00 cutoff) so you arrive home on schedule.
        </p>
      </div>

      <div className="rounded-xl bg-surface-peach p-3 space-y-1">
        <h4 className="flex items-start gap-1.5 font-semibold text-ink">
          <Users className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
          <span>Group Travel & Vehicle Fleet Scaling</span>
        </h4>
        <p>
          Groups of 1–4 are modeled as a standard car. Groups of 5–6 are modeled as an SUV. Groups of 7+ automatically scale fuel and toll allowances for a multi-car convoy or a Tempo Traveller arrangement.
        </p>
      </div>

      <div className="rounded-xl bg-surface-peach p-3 space-y-1">
        <h4 className="flex items-start gap-1.5 font-semibold text-ink">
          <IndianRupee className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
          <span>How are trip expenses calculated?</span>
        </h4>
        <p>
          We model round-trip fuel, toll plaza charges, hotel stays (twin-sharing rooms), and official landmark entry tickets. Food and shopping are personal choices and excluded from automated estimates.
        </p>
      </div>

      <div className="rounded-xl bg-surface-peach p-3 space-y-1">
        <h4 className="flex items-start gap-1.5 font-semibold text-ink">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
          <span>Zero Accounts & Privacy</span>
        </h4>
        <p>
          @48 requires no login, passwords, cookies, or phone numbers. Saved trips live only in your browser&apos;s private localStorage. Share links encode all itinerary parameters cleanly into the URL.
        </p>
      </div>

      <section className="rounded-xl border border-border bg-white p-3 space-y-2">
        <div className="space-y-0.5">
          <h4 className="flex items-center gap-1.5 font-semibold text-ink">
            <Compass className="h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
            <span>Coming soon</span>
          </h4>
          <p className="text-xs text-muted">
            Places we are checking for future trips. You cannot plan these yet.
          </p>
        </div>
        <ul className="flex flex-wrap gap-1.5">
          {CANDIDATE_DESTINATIONS.map(candidate => (
            <li
              key={candidate.id}
              className="rounded-full border border-border bg-surface-peach px-2.5 py-1 text-xs font-medium text-ink"
            >
              {candidate.name}
            </li>
          ))}
        </ul>
      </section>

      <PhotoCredits />
    </div>
  );
}

/**
 * Account-free Help & Reality-Check Guide sheet with planning explanations,
 * upcoming unverified corridors ("Coming soon", names only), and Wikimedia photo credits.
 */
export default function HelpSheetModal({ open, onClose }: HelpSheetModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="How @48 Works"
      title="Help & Reality-Check Guide"
      closeLabel="Close"
      maxWidth="lg"
      backdropClassName="items-end sm:items-center p-3"
      panelClassName="max-h-[85dvh] text-ink"
    >
      <HelpSheetContent />
    </Modal>
  );
}
