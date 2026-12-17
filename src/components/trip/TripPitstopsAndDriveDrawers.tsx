import { ChevronDown, Coffee, MapPin, Timer } from 'lucide-react';
import type { Destination, Pitstop } from '../../types';
import { formatDuration, plural } from '../../utils/formatters';
import Card from '../ui/Card';
import TactileButton from '../ui/TactileButton';

export interface TripPitstopsAndDriveDrawersProps {
  dest: Destination;
  filteredStops: Pitstop[];
  selectedPitstopIds: string[];
  isPitstopsOpen: boolean;
  setIsPitstopsOpen: (open: boolean) => void;
  dietaryFilter: 'all' | 'veg' | 'non-veg';
  setDietaryFilter: (filter: 'all' | 'veg' | 'non-veg') => void;
  togglePitstop: (id: string) => void;
  isDelayScenarioOpen: boolean;
  setIsDelayScenarioOpen: (open: boolean) => void;
  drivingAdjustmentMinutes: number;
  setDrivingAdjustment: (mins: number) => void;
}

/** Progressive-disclosure drawers for corridor highway pitstops and extra drive allowances. */
export default function TripPitstopsAndDriveDrawers({
  dest,
  filteredStops,
  selectedPitstopIds,
  isPitstopsOpen,
  setIsPitstopsOpen,
  dietaryFilter,
  setDietaryFilter,
  togglePitstop,
  isDelayScenarioOpen,
  setIsDelayScenarioOpen,
  drivingAdjustmentMinutes,
  setDrivingAdjustment,
}: TripPitstopsAndDriveDrawersProps) {
  return (
    <>
      {/* PROGRESSIVE DISCLOSURE 1: Verified Highway Pitstops (Collapsible Drawer) */}
      <Card surface="white" padding="none" className="overflow-hidden">
        <button
          type="button"
          onClick={() => setIsPitstopsOpen(!isPitstopsOpen)}
          className="w-full p-4 sm:p-5 flex items-center justify-between text-left hover:bg-surface-peach/40 transition-colors cursor-pointer focus-visible:!outline-offset-[-3px]"
          aria-expanded={isPitstopsOpen}
        >
          <div className="flex items-start gap-2.5">
            <Coffee className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 className="type-title text-ink">
                Verified Highway Pitstops ({filteredStops.length} Along Corridor)
              </h2>
              <p className="text-xs text-muted">
                {selectedPitstopIds.length > 0
                  ? `${plural(selectedPitstopIds.length, 'pitstop')} selected for this trip`
                  : 'Curated highway rest stops with verified coordinates & dining'}
              </p>
            </div>
          </div>

          <span className="rounded-xl border border-border bg-surface-peach px-3 py-1 type-label font-semibold text-ink flex items-center gap-1">
            <span>{isPitstopsOpen ? 'Hide' : 'Explore'}</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${isPitstopsOpen ? 'rotate-180' : ''}`}
              strokeWidth={2}
              aria-hidden="true"
            />
          </span>
        </button>

        {isPitstopsOpen && (
          <div className="p-4 sm:p-5 pt-0 space-y-3 border-t border-border animate-in fade-in duration-200">
            {/* Dietary Filter Pills */}
            <div className="flex items-center justify-between gap-2 pt-3">
              <span className="type-label font-semibold text-muted">Dietary Preference:</span>
              <div className="flex items-center gap-1 bg-surface-peach p-1 rounded-xl border border-border">
                {(['all', 'veg', 'non-veg'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setDietaryFilter(f)}
                    className={`min-h-[44px] min-w-[44px] rounded-lg px-2.5 py-1 type-label font-semibold transition-all cursor-pointer ${
                      dietaryFilter === f
                        ? 'bg-brand-strong text-white shadow-2xs'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {f === 'all' ? 'All Food' : f === 'veg' ? 'Pure Veg' : 'Non-Veg'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-2.5">
              {filteredStops.map(stop => {
                const isSelected = selectedPitstopIds.includes(stop.id);

                return (
                  <div
                    key={stop.id}
                    className={`rounded-xl border p-3 text-xs transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-brand bg-surface-peach shadow-2xs'
                        : 'border-border bg-white hover:border-brand/30'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <strong className="font-semibold text-ink">{stop.name}</strong>
                        <span className="rounded bg-white border border-border px-1.5 py-0.2 text-xs font-semibold text-muted">
                          {stop.categoryLabel}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-muted">
                        <MapPin className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
                        {stop.location.address} · {stop.dwellMinutes}m dwell · {stop.dietary || 'Food & Rest'}
                      </p>
                    </div>

                    <TactileButton
                      variant={isSelected ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => togglePitstop(stop.id)}
                      className="min-h-[44px] !px-3 !py-2 text-xs shrink-0"
                    >
                      {isSelected ? '✓ Added' : '+ Add Stop'}
                    </TactileButton>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* PROGRESSIVE DISCLOSURE 2: "What if the drive takes longer?" Scenario Adjustment (Collapsible Drawer) */}
      <Card surface="white" padding="none" className="overflow-hidden">
        <button
          type="button"
          onClick={() => setIsDelayScenarioOpen(!isDelayScenarioOpen)}
          className="w-full p-4 sm:p-5 flex items-center justify-between text-left hover:bg-surface-peach/40 transition-colors cursor-pointer focus-visible:!outline-offset-[-3px]"
          aria-expanded={isDelayScenarioOpen}
        >
          <div className="flex items-start gap-2.5">
            <Timer className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 className="type-title text-ink">What if the drive takes longer?</h2>
              <p className="text-xs leading-relaxed text-muted">
                {drivingAdjustmentMinutes !== 0
                  ? `Active delay allowance: ${formatDuration(drivingAdjustmentMinutes, true)} extra`
                  : 'Test highway delay scenarios against your return deadline'}
              </p>
            </div>
          </div>

          <span className="rounded-xl border border-border bg-surface-peach px-3 py-1 type-label font-semibold text-ink flex items-center gap-1">
            <span>{isDelayScenarioOpen ? 'Hide' : 'Test Scenarios'}</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${isDelayScenarioOpen ? 'rotate-180' : ''}`}
              strokeWidth={2}
              aria-hidden="true"
            />
          </span>
        </button>

        {isDelayScenarioOpen && (
          <div className="p-4 sm:p-5 pt-0 space-y-3.5 border-t border-border animate-in fade-in duration-200">
            <div className="flex flex-wrap items-center justify-between gap-1 pt-3">
              <p className="text-xs leading-relaxed text-muted">
                Add extra travel time to see how it affects your itinerary and return deadline.
              </p>
              <span className="rounded-full bg-surface-peach border border-border px-2.5 py-0.5 type-label font-semibold text-brand-strong">
                Planning scenario · Not live GPS
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="type-label font-semibold text-ink">Extra travel allowance:</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDrivingAdjustment(drivingAdjustmentMinutes - 15)}
                  disabled={drivingAdjustmentMinutes <= -60}
                  className="h-11 w-11 rounded-lg bg-surface-peach border border-border-strong type-label font-semibold text-ink hover:bg-surface-peach-strong disabled:opacity-30 cursor-pointer"
                >
                  −15
                </button>
                <span className="min-w-12 text-center type-label type-num text-ink">
                  {drivingAdjustmentMinutes > 0
                    ? `+${drivingAdjustmentMinutes}m`
                    : drivingAdjustmentMinutes < 0
                    ? `${drivingAdjustmentMinutes}m`
                    : '0m'}
                </span>
                <button
                  type="button"
                  onClick={() => setDrivingAdjustment(drivingAdjustmentMinutes + 15)}
                  disabled={drivingAdjustmentMinutes >= 120}
                  className="h-11 w-11 rounded-lg bg-surface-peach border border-border-strong type-label font-semibold text-ink hover:bg-surface-peach-strong disabled:opacity-30 cursor-pointer"
                >
                  +15
                </button>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                {([0, 30, 45, 60] as const).map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setDrivingAdjustment(p)}
                    className={`min-h-[44px] min-w-[44px] rounded-lg px-2.5 py-1 type-label font-semibold cursor-pointer transition-colors ${
                      drivingAdjustmentMinutes === p
                        ? 'bg-brand-strong text-white shadow-xs'
                        : 'bg-surface-peach border border-border-strong text-ink hover:bg-white'
                    }`}
                  >
                    {p === 0 ? 'Baseline' : `+${p}m`}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-xs text-muted leading-relaxed">
              Standard 20% highway traffic buffer (+{formatDuration(Math.round(dest.baselineOneWayDriveMinutes * 0.20))}) is always active. Use these controls to stress-test your return margin against extra toll gate slowdowns or roadwork delays.
            </p>
          </div>
        )}
      </Card>
    </>
  );
}
