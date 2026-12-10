import { useState } from 'react';
import { ChevronDown, IndianRupee, Landmark, MapPin, ShieldCheck, Timer } from 'lucide-react';

/**
 * Compact, expandable trust note "How @48 plans your trip"
 * Warm, elegant palette, transparent assumptions.
 */
export default function TrustNote() {
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="rounded-2xl border border-border bg-surface-peach p-4 sm:p-5 text-xs text-ink transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg bg-white border border-border text-brand-strong text-xs">
            <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
              How @48 plans your trip
            </h3>
            <p className="mt-1 text-xs text-muted leading-relaxed">
              We calculate road trips using real highway distances from Bengaluru with mandatory weekend contingency traffic buffers (+20%). Operating hours, daylight windows, and rest stops are verified against local regulations. Feasibility scores are deterministic — computed mathematically from your chosen dates and times, not guessed by AI.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded(prev => !prev)}
          aria-expanded={expanded}
          className="relative inline-flex items-center gap-1 flex-shrink-0 rounded-lg border border-border bg-white px-2.5 py-1 text-xs font-bold text-brand-strong hover:bg-surface-cream transition-colors cursor-pointer after:content-[''] after:absolute after:left-1/2 after:top-1/2 after:-translate-x-1/2 after:-translate-y-1/2 after:min-h-[44px] after:min-w-[44px] after:w-full after:h-full"
        >
          <span>{expanded ? 'Hide Details' : 'Learn More'}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`}
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>
      </div>

      {expanded && (
        <div className="mt-4 pt-3.5 border-t border-border grid sm:grid-cols-2 gap-3 text-xs animate-fadeIn">
          <div className="rounded-xl border border-border bg-white p-3 space-y-1">
            <strong className="flex items-start gap-1.5 text-ink text-xs uppercase tracking-wider font-bold">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
              <span>Departure Hub Baseline</span>
            </strong>
            <p className="text-muted leading-relaxed text-xs">
              Calculated from Central Bengaluru (MG Road baseline) with corridor adjustments for Whitefield, Hebbal, Indiranagar, and Electronic City.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-3 space-y-1">
            <strong className="flex items-start gap-1.5 text-ink text-xs uppercase tracking-wider font-bold">
              <Timer className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
              <span>Traffic Buffer Model (+20%)</span>
            </strong>
            <p className="text-muted leading-relaxed text-xs">
              Applies a conservative +20% weekend highway contingency buffer to absorb city crawl, NICE road delays, and toll plaza queues.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-3 space-y-1">
            <strong className="flex items-start gap-1.5 text-ink text-xs uppercase tracking-wider font-bold">
              <Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
              <span>Operating Hours Database</span>
            </strong>
            <p className="text-muted leading-relaxed text-xs">
              Monitored attraction timings prevent being locked out. Checkpoints like Bandipur Forest Gate (21:00–06:00 curfew) are flagged before booking.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-white p-3 space-y-1">
            <strong className="flex items-start gap-1.5 text-ink text-xs uppercase tracking-wider font-bold">
              <IndianRupee className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
              <span>Transparent Cost Model</span>
            </strong>
            <p className="text-muted leading-relaxed text-xs">
              Models fuel, tolls, twin-sharing hotel rooms, and official landmark entry tickets. Scales transparently across solo, SUV, or multi-car groups.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
