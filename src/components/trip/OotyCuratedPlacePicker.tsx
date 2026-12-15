import { Clock, Coffee, MapPin, Plus, Ticket, TriangleAlert } from 'lucide-react';
import type { CustomPlannedActivity } from '../../types';
import {
  findOotyAttractionByName,
  getOotyCuratedAddAreas,
} from '../../data/ootyData';
import { formatDuration } from '../../utils/formatters';
import { formatOotyCheckLocallyText } from '../../utils/ootyHoursWarnings';

export interface OotyCuratedPlacePickerProps {
  currentActiveDay: number;
  maxFreeWindowMinutes: number;
  existingCustomActivities: CustomPlannedActivity[];
  onAddCuratedStop: (stop: {
    name: string;
    durationMinutes: number;
    costPerPersonINR: number;
  }) => void;
}

/** Ooty-only curated optional stop catalog grouped by area for adding via ca= customActivities. */
export default function OotyCuratedPlacePicker({
  currentActiveDay,
  maxFreeWindowMinutes,
  existingCustomActivities,
  onAddCuratedStop,
}: OotyCuratedPlacePickerProps) {
  const areaGroups = getOotyCuratedAddAreas();

  return (
    <div className="space-y-4 border-b border-border pb-4">
      <div className="space-y-1">
        <h4 className="type-body font-semibold text-ink">Ooty places to add</h4>
        <p className="type-label text-muted leading-relaxed">
          Add optional Ooty places to Day <span className="type-num">{currentActiveDay}</span>. They are suggestions and never block your plan.
        </p>
      </div>

      <div className="space-y-4">
        {areaGroups.map(({ area, items }) => (
          <div key={area.id} className="space-y-2.5">
            <div>
              <h5 className="type-label font-semibold uppercase tracking-wider text-ink">
                {area.label}
              </h5>
              <p className="type-label text-muted">{area.roleDescription}</p>
            </div>

            <div className="space-y-2.5">
              {items.map(({ attraction, spec, durationMinutes, breakdownText, nearby }) => {
                const alreadyOnDay = existingCustomActivities.some(
                  ca =>
                    ca.day === currentActiveDay &&
                    findOotyAttractionByName(ca.name)?.id === attraction.id
                );
                const mayNotFitDay = durationMinutes > maxFreeWindowMinutes;
                const nearbyText =
                  nearby.places.length > 0
                    ? `Food & fuel within 5 km: ${nearby.places
                        .map(p => `${p.placeName} (${p.driveMinutes} min)`)
                        .join(', ')}`
                    : nearby.note ?? 'No food or fuel listed nearby';

                return (
                  <div
                    key={attraction.id}
                    className="rounded-xl border border-border bg-surface-peach/50 p-3 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="type-secondary font-semibold text-ink">
                            {attraction.name}
                          </strong>
                          {alreadyOnDay && (
                            <span className="rounded-md bg-surface-sage border border-border px-2 py-0.5 type-label font-semibold text-ink">
                              Added on Day {currentActiveDay}
                            </span>
                          )}
                        </div>
                        <p className="type-label text-muted">{spec.roleSummary}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onAddCuratedStop({
                            name: attraction.name,
                            durationMinutes,
                            costPerPersonINR: spec.costPerPersonINR,
                          })
                        }
                        className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-border-strong bg-white px-3 py-2 type-label font-semibold text-ink hover:bg-surface-peach transition-colors shrink-0 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                        <span>Add to Day {currentActiveDay}</span>
                      </button>
                    </div>

                    <div className="space-y-1 type-label text-muted leading-relaxed">
                      <p className="text-ink">
                        <Clock
                          className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-ink"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="type-num font-semibold">{formatDuration(durationMinutes)}</span>{' '}
                        <span aria-hidden="true">·</span> {breakdownText}
                      </p>
                      <p>
                        <Ticket
                          className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-muted"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        {attraction.fee.displayText}
                      </p>
                      <p>
                        <Clock
                          className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-muted"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        {attraction.hours.checkLocally && attraction.hours.hoursContext
                          ? formatOotyCheckLocallyText(attraction.hours)
                          : attraction.hours.displayText}
                      </p>
                      {spec.farNote && (
                        <p className="text-ink">
                          <MapPin
                            className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-brand-strong"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          {spec.farNote}
                        </p>
                      )}
                      <p>
                        <Coffee
                          className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-muted"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        {nearbyText}
                      </p>
                      {mayNotFitDay && (
                        <p className="text-verdict-tight font-semibold pt-0.5">
                          <TriangleAlert
                            className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          May not fit Day {currentActiveDay}. Try another day or a longer trip.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
