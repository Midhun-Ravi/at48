import { CircleCheck, Info, Map, Mountain, OctagonAlert, Target, Trees, TriangleAlert, X } from 'lucide-react';
import type { DestinationGuide } from '../data/destinationGuides';
import { getDestinationImage } from '../data/images';

interface DestinationGuideModalProps {
  guide: DestinationGuide | null;
  onClose: () => void;
  onSelectDestination?: (destinationId: string) => void;
}

export default function DestinationGuideModal({
  guide,
  onClose,
  onSelectDestination,
}: DestinationGuideModalProps) {
  if (!guide) return null;

  const heroImg = getDestinationImage(guide.destinationId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-fadeIn"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-border bg-white text-ink shadow-2xl space-y-5">
        {/* Modal Hero Header with Image */}
        <div className="relative aspect-[16/9] sm:aspect-[21/9] w-full overflow-hidden bg-slate-100 rounded-t-3xl">
          {heroImg ? (
            <img
              src={heroImg.src}
              alt={heroImg.alt}
              loading="lazy"
              className="h-full w-full object-cover"
              onError={e => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-surface-peach text-muted">
              <Mountain className="h-10 w-10" strokeWidth={1.75} aria-hidden="true" />
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 photo-card-scrim" />

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 inline-flex items-center justify-center rounded-full bg-black/60 backdrop-blur-xs p-2 text-white hover:bg-black/80 transition-colors cursor-pointer"
            aria-label="Close Guide"
          >
            <X className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          </button>

          <div className="absolute bottom-3 left-4 right-4 text-white">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="rounded-full bg-brand-strong px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider">
                Destination Guide
              </span>
              <span className="rounded-full bg-white/20 backdrop-blur-xs px-2.5 py-0.5 text-xs font-semibold">
                {guide.durationDays} Calendar Day{guide.durationDays > 1 ? 's' : ''}
              </span>
            </div>
            <h2 id="guide-title" className="text-2xl sm:text-3xl font-black">
              {guide.destinationName}
            </h2>
            {heroImg && (
              <span className="text-xs text-white/80 block mt-0.5">
                Photo: {heroImg.author} · {heroImg.license}
              </span>
            )}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-5 -mt-2">
          {/* Why Visit */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-strong">Why Visit?</h3>
            <p className="mt-1 text-sm text-ink leading-relaxed font-medium">
              {guide.whyVisit}
            </p>
          </div>

          {/* Duration & Fit Verdict */}
          <div className="rounded-2xl bg-surface-peach border border-border p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted">
                Trip Duration Analysis
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                  guide.durationFitVerdict === 'ideal'
                    ? 'bg-surface-peach text-ink border-border'
                    : guide.durationFitVerdict === 'tight'
                    ? 'bg-surface-peach text-ink border-border'
                    : 'bg-stone-50 text-ink border-border'
                }`}
              >
                {guide.durationFitVerdict === 'ideal' ? (
                  <>
                    <CircleCheck className="h-3.5 w-3.5 shrink-0 text-verdict-comfortable" strokeWidth={1.75} aria-hidden="true" />
                    <span>Ideal Window</span>
                  </>
                ) : guide.durationFitVerdict === 'tight' ? (
                  <>
                    <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-verdict-tight" strokeWidth={1.75} aria-hidden="true" />
                    <span>Tight Schedule</span>
                  </>
                ) : (
                  <>
                    <Trees className="h-3.5 w-3.5 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
                    <span>Extended Leisure</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-ink leading-relaxed">
              {guide.durationNote}
            </p>
            <p className="text-xs text-muted border-t border-border pt-2">
              <strong>Benchmark Recommendation:</strong> {guide.idealDuration}
            </p>
          </div>

          {/* Highlights & What to Prioritize */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-border bg-white p-4 space-y-2 shadow-xs">
              <h4 className="flex items-start gap-1.5 text-xs font-bold uppercase tracking-wider text-ink">
                <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
                <span>Top Must-See Highlights</span>
              </h4>
              <ul className="text-xs text-muted space-y-1.5 list-disc list-inside">
                {guide.whatToPrioritize.map((item, i) => (
                  <li key={i} className="text-ink font-medium">{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-border bg-white p-4 space-y-2 shadow-xs">
              <h4 className="flex items-start gap-1.5 text-xs font-bold uppercase tracking-wider text-ink">
                <OctagonAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
                <span>What to Skip if Time is Tight</span>
              </h4>
              <ul className="text-xs text-muted space-y-1.5 list-disc list-inside">
                {guide.whatToSkipIfTight.map((item, i) => (
                  <li key={i} className="text-muted">{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Recommended Geographical / Timing Order */}
          <div className="rounded-2xl border border-border bg-white p-4 space-y-2.5 shadow-xs">
            <h4 className="flex items-start gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-strong">
              <Map className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Recommended Visiting Order</span>
            </h4>
            <div className="space-y-2 text-xs">
              {guide.recommendedOrder.map((step, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-surface-peach text-brand-strong text-xs font-black border border-border">
                    {i + 1}
                  </span>
                  <span className="text-ink leading-relaxed">{step}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Free-Time Ideas */}
          {guide.freeTimeIdeas.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="flex items-start gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
                <Trees className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Recommended Free-Time Experiences</span>
              </h4>
              <div className="grid sm:grid-cols-2 gap-2 text-xs">
                {guide.freeTimeIdeas.map((idea, i) => (
                  <div key={i} className="rounded-xl border border-border bg-surface-peach p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-ink">{idea.title}</strong>
                      <span className="text-xs font-semibold text-brand-strong capitalize shrink-0">
                        {idea.durationMins}m · {idea.category}
                      </span>
                    </div>
                    <p className="text-xs text-muted leading-relaxed">{idea.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Practical Cautions */}
          <div className="rounded-2xl border border-border bg-surface-peach p-4 space-y-2 text-xs text-ink">
            <h4 className="font-bold flex items-start gap-1.5 text-ink">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-verdict-tight" strokeWidth={1.75} aria-hidden="true" />
              <span>Practical Road & Operating Cautions</span>
            </h4>
            <ul className="space-y-1 list-disc list-inside text-muted">
              {guide.practicalCautions.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>

          {/* Trust Disclosure Banner */}
          {!guide.isSchedulable && (
            <div className="flex items-start gap-2 rounded-xl bg-surface-peach border border-border p-3 text-xs text-muted leading-relaxed">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
              <span>
                <strong>Trip Inspiration:</strong> This destination is part of our upcoming curated corridor catalog. Verified attraction timetables and deterministic feasibility calculations will unlock as field data is finalized.
              </span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border bg-white px-5 py-2.5 text-xs font-bold text-muted hover:bg-surface-peach transition-colors cursor-pointer"
            >
              Close
            </button>
            {guide.isSchedulable && onSelectDestination && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectDestination(guide.destinationId);
                }}
                className="rounded-xl bg-brand-strong px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-strong-hover transition-colors cursor-pointer shadow-xs"
              >
                Customize Schedule →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
