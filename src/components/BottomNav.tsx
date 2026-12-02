import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { CircleQuestionMark, Compass, House, IndianRupee, Lock, Luggage, Timer, Trash2, Users, X } from 'lucide-react';
import { DESTINATIONS } from '../data/destinations';
import { getDestinationImage } from '../data/images';
import { getSavedTrips, deleteSavedTrip, type SavedTrip } from '../utils/savedTrips';
import { CANDIDATE_DESTINATIONS } from '../engine/recommendations';

export default function BottomNav() {
  const location = useLocation();
  const [activeModal, setActiveModal] = useState<'explore' | 'mytrip' | 'help' | null>(null);
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);

  useEffect(() => {
    if (activeModal === 'mytrip') {
      setSavedTrips(getSavedTrips());
    }
  }, [activeModal]);

  const handleDelete = (id: string) => {
    const remaining = deleteSavedTrip(id);
    setSavedTrips(remaining);
  };

  const closeModal = () => setActiveModal(null);

  return (
    <>
      {/* Floating Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md rounded-2xl border border-border bg-white/95 backdrop-blur-md px-3 py-2 shadow-xl mb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-center justify-around">
          {/* Home */}
          <Link
            to="/"
            onClick={closeModal}
            className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl text-xs font-medium transition-colors ${
              location.pathname === '/' && !activeModal
                ? 'text-brand-strong font-bold'
                : 'text-muted hover:text-ink'
            }`}
          >
            <House className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Home</span>
          </Link>

          {/* Explore */}
          <button
            type="button"
            onClick={() => setActiveModal(activeModal === 'explore' ? null : 'explore')}
            className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              activeModal === 'explore'
                ? 'text-brand-strong font-bold'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Compass className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Explore</span>
          </button>

          {/* Plan (Center Prominent CTA) */}
          <Link
            to="/plan"
            onClick={closeModal}
            className="flex flex-col items-center -mt-5 group"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-strong text-white shadow-lg shadow-brand/30 border-2 border-white group-hover:bg-brand-strong-hover group-active:scale-95 transition-all">
              <span className="text-xl font-black leading-none">+</span>
            </div>
            <span className="text-xs font-bold text-ink mt-1">Plan</span>
          </Link>

          {/* My Trip */}
          <button
            type="button"
            onClick={() => setActiveModal(activeModal === 'mytrip' ? null : 'mytrip')}
            className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              activeModal === 'mytrip'
                ? 'text-brand-strong font-bold'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Luggage className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>My Trip</span>
          </button>

          {/* Help */}
          <button
            type="button"
            onClick={() => setActiveModal(activeModal === 'help' ? null : 'help')}
            className={`flex flex-col items-center gap-1 py-1 px-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              activeModal === 'help'
                ? 'text-brand-strong font-bold'
                : 'text-muted hover:text-ink'
            }`}
          >
            <CircleQuestionMark className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Help</span>
          </button>
        </div>
      </nav>

      {/* Explore Modal */}
      {activeModal === 'explore' && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-3 animate-fadeIn">
          <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl border border-border bg-white text-ink p-5 sm:p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-brand-strong">Destination Directory</span>
                <h3 className="text-xl font-black text-ink">Bengaluru Weekend Escapes</h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="inline-flex items-center justify-center rounded-full bg-surface-peach p-2 text-muted hover:text-ink transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="flex h-2 w-2 rounded-full bg-brand animate-pulse" />
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-strong">
                    4 Verified & Schedulable Corridors
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {DESTINATIONS.map(d => {
                    const img = getDestinationImage(d.id);
                    return (
                      <div
                        key={d.id}
                        className="overflow-hidden rounded-xl border border-border bg-surface-peach hover:bg-surface-peach-strong/40 transition-colors p-3 flex flex-col justify-between"
                      >
                        <div className="flex items-start gap-3">
                          {img && (
                            <img
                              src={img.src}
                              alt={img.alt}
                              className="h-12 w-12 rounded-lg object-cover flex-shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-ink">{d.name}</h4>
                            <p className="text-xs text-muted leading-snug">{d.routeName}</p>
                            <p className="text-xs text-brand-strong mt-0.5">~{d.oneWayDistanceKm} km · ~{Math.round(d.baselineOneWayDriveMinutes / 60)}h base drive</p>
                          </div>
                        </div>
                        <Link
                          to={`/schedule/${d.id}`}
                          onClick={closeModal}
                          className="mt-2.5 inline-block text-center rounded-lg bg-brand-strong text-white hover:bg-brand-strong-hover py-1 text-xs font-bold transition-colors"
                        >
                          Plan Trip →
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-2 pt-2 border-t border-border">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-strong">
                    More Escapes to Explore (8 Additional Ideas)
                  </span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {CANDIDATE_DESTINATIONS.map(c => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-border bg-white p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-ink">{c.name}</span>
                        <span className="shrink-0 whitespace-nowrap rounded bg-surface-peach text-brand-strong border border-border px-1.5 py-0.5 text-xs font-bold">
                          Trip Idea
                        </span>
                      </div>
                      <p className="text-xs text-muted">{c.routeName} ({c.approxDriveLabel})</p>
                      <p className="text-xs text-muted leading-snug">{c.highlights}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* My Trip Modal */}
      {activeModal === 'mytrip' && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-3 animate-fadeIn">
          <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl border border-border bg-white text-ink p-5 sm:p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-brand-strong">Account-Free Storage</span>
                <h3 className="text-xl font-black text-ink">Saved Trips on This Device</h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="inline-flex items-center justify-center rounded-full bg-surface-peach p-2 text-muted hover:text-ink transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            {savedTrips.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center space-y-3">
                <Luggage className="mx-auto h-8 w-8 text-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <h4 className="text-base font-bold text-ink">No saved trips yet</h4>
                <p className="text-xs text-muted max-w-xs mx-auto">
                  When you review a trip in Step 4, click "Save Trip to This Device" to keep your customized itinerary right here without an account.
                </p>
                <div className="pt-2">
                  <Link
                    to="/plan"
                    onClick={closeModal}
                    className="inline-block rounded-xl bg-brand-strong text-white px-4 py-2 text-xs font-bold hover:bg-brand-strong-hover transition-colors"
                  >
                    Plan a New Trip →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {savedTrips.map(trip => (
                  <div
                    key={trip.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-surface-peach p-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <strong className="text-sm font-bold text-ink">{trip.destinationName}</strong>
                        {trip.organizerName && (
                          <span className="rounded bg-surface-peach border border-border px-2 py-0.5 text-xs font-bold text-brand-strong">
                            By {trip.organizerName}
                          </span>
                        )}
                      </div>
                      <p className="text-muted">
                        {trip.departureDateTime.slice(0, 10)} → {trip.returnDeadlineDateTime.slice(0, 10)} · {trip.partySize} {trip.partySize === 1 ? 'traveler' : 'travelers'}
                      </p>
                      <p className="text-xs text-muted">
                        Budget: ₹{trip.perPersonBudgetINR.toLocaleString('en-IN')}/person · Saved {new Date(trip.savedAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={trip.shareUrl ? trip.shareUrl.replace(/^[a-z]+:\/\/[^/]+/i, '') : `/schedule/${trip.destinationId}`}
                        onClick={closeModal}
                        className="rounded-lg bg-brand-strong text-white px-3 py-1.5 font-bold hover:bg-brand-strong-hover transition-colors text-center"
                      >
                        Open Itinerary
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(trip.id)}
                        className="inline-flex items-center justify-center rounded-lg border border-border bg-white px-2.5 py-1.5 text-verdict-blocker hover:bg-verdict-blocker-bg font-bold transition-colors cursor-pointer"
                        aria-label="Delete saved trip"
                        title="Delete saved trip"
                      >
                        <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Help Modal */}
      {activeModal === 'help' && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-3 animate-fadeIn">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl border border-border bg-white text-ink p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-brand-strong">How @48 Works</span>
                <h3 className="text-xl font-black text-ink">Help & Reality-Check Guide</h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="inline-flex items-center justify-center rounded-full bg-surface-peach p-2 text-muted hover:text-ink transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-muted">
              <div className="rounded-xl bg-surface-peach p-3 space-y-1">
                <h4 className="flex items-start gap-1.5 font-bold text-ink">
                  <Timer className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
                  <span>Why are travel times longer than GPS navigation?</span>
                </h4>
                <p>
                  Navigation apps show best-case driving times with no stops. @48 adds mandatory 20% highway contingency buffers, handles ghat climbs, and checks checkpoint curfews (such as Bandipur NH 766 21:00 cutoff) so you arrive home on schedule.
                </p>
              </div>

              <div className="rounded-xl bg-surface-peach p-3 space-y-1">
                <h4 className="flex items-start gap-1.5 font-bold text-ink">
                  <Users className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
                  <span>Group Travel & Vehicle Fleet Scaling</span>
                </h4>
                <p>
                  Groups of 1–4 are modeled as a standard car. Groups of 5–6 are modeled as an SUV. Groups of 7+ automatically scale fuel and toll allowances for a multi-car convoy or a Tempo Traveller arrangement.
                </p>
              </div>

              <div className="rounded-xl bg-surface-peach p-3 space-y-1">
                <h4 className="flex items-start gap-1.5 font-bold text-ink">
                  <IndianRupee className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
                  <span>How are trip expenses calculated?</span>
                </h4>
                <p>
                  We model round-trip fuel, toll plaza charges, hotel stays (twin-sharing rooms), and official landmark entry tickets. Food and shopping are personal choices and excluded from automated estimates.
                </p>
              </div>

              <div className="rounded-xl bg-surface-peach p-3 space-y-1">
                <h4 className="flex items-start gap-1.5 font-bold text-ink">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
                  <span>Zero Accounts & Privacy</span>
                </h4>
                <p>
                  @48 requires no login, passwords, cookies, or phone numbers. Saved trips live only in your browser's private localStorage. Share links encode all itinerary parameters cleanly into the URL.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
