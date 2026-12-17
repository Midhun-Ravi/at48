import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import type { UserConstraints } from '../types';
import { evaluateFeasibility, getCalendarDaysCount, parseIST } from '../engine/scheduler';
import { getDestination } from '../data/destinations';
import { buildShareableParams } from '../utils/tripShare';
import { format12HourTime } from '../utils/formatters';
import { upcomingWeekend } from '../App';
import MonthCalendarPicker from '../components/MonthCalendarPicker';
import TactileButton from '../components/ui/TactileButton';
import HomePhotoCollage from '../components/home/HomePhotoCollage';
import HomeHeroScene from '../components/home/HomeHeroScene';

type Props = { inputs: UserConstraints; setInputs: Dispatch<SetStateAction<UserConstraints>> };

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const DEP_TIME_PRESETS = ['06:00', '07:00', '08:00'] as const;
const BUDGET_PRESETS = [3000, 6000, 10000] as const;

export function derivePlanningModeFromPartySize(partySize: number): 'solo' | 'group' {
  return partySize === 1 ? 'solo' : 'group';
}

/** Build 30-minute return time options (4:00 pm–11:00 pm) labelled with actual return date weekday. */
export function buildReturnTimeOptions(returnDateTime: string): Array<{ value: string; label: string }> {
  const datePart = returnDateTime.slice(0, 10);
  const currentTime = returnDateTime.slice(11, 16) || '20:30';
  const dayIdx = new Date(`${datePart}T12:00:00Z`).getUTCDay();
  const weekday = Number.isNaN(dayIdx) ? 'Sun' : WEEKDAY_SHORT[dayIdx];

  const options: Array<{ value: string; label: string }> = [];
  for (let mins = 16 * 60; mins <= 23 * 60; mins += 30) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const value = `${h < 10 ? `0${h}` : h}:${m === 0 ? '00' : '30'}`;
    options.push({ value, label: `${weekday} ${format12HourTime(value)}` });
  }

  if (currentTime && !options.some(o => o.value === currentTime)) {
    options.push({ value: currentTime, label: `${weekday} ${format12HourTime(currentTime)}` });
    options.sort((a, b) => a.value.localeCompare(b.value));
  }

  return options;
}

/** Build dynamic guest=1 example Mysuru itinerary URL from real upcoming weekend & engine evaluation. */
export function buildExampleTripPath(nowMs = Date.now()): string {
  const [dep, ret] = upcomingWeekend(nowMs, 0);
  const exampleInputs: UserConstraints = {
    departureDateTime: dep,
    returnDeadlineDateTime: ret,
    pace: 'balanced',
    perPersonBudgetINR: 6000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
    selectedPitstopIds: [],
    organizerName: '',
    planningMode: 'group',
    destinationAdjustments: {},
  };

  const mysuru = getDestination('mysuru');
  if (mysuru) {
    evaluateFeasibility(mysuru, exampleInputs);
  }

  const params = buildShareableParams('mysuru', exampleInputs);
  params.set('guest', '1');
  return `/schedule/mysuru?${params.toString()}`;
}

export function validatePlanConstraints(inputs: UserConstraints): void {
  const depEpoch = parseIST(inputs.departureDateTime);
  const retEpoch = parseIST(inputs.returnDeadlineDateTime);

  if (retEpoch <= depEpoch) {
    throw new Error('Return time must be after departure time in Indian Standard Time (IST).');
  }

  const numDays = getCalendarDaysCount(inputs.departureDateTime, inputs.returnDeadlineDateTime);
  if (numDays < 1 || numDays > 4) {
    throw new Error('Trips covering 5 or more calendar dates are outside what @48 can plan today.');
  }

  if (!Number.isInteger(inputs.partySize) || inputs.partySize < 1) {
    throw new Error('Please enter a party size of at least 1 traveler.');
  }

  if (inputs.perPersonBudgetINR < 0 || !Number.isFinite(inputs.perPersonBudgetINR)) {
    throw new Error('Please enter a valid non-negative per-person budget.');
  }
}

export default function InputScreen({ inputs, setInputs }: Props) {
  const nav = useNavigate();
  const [error, setError] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);
  const [showAdjustDetails, setShowAdjustDetails] = useState(false);

  const [thisDep, thisRet] = upcomingWeekend(Date.now(), 0);
  const [nextDep, nextRet] = upcomingWeekend(Date.now(), 1);
  const depDate = inputs.departureDateTime.slice(0, 10);
  const depTime = inputs.departureDateTime.slice(11, 16) || '08:00';
  const retDate = inputs.returnDeadlineDateTime.slice(0, 10);
  const retTime = inputs.returnDeadlineDateTime.slice(11, 16) || '20:30';

  const whenPreset: 'this' | 'next' | 'custom' = showCalendar
    ? 'custom'
    : depDate === thisDep.slice(0, 10) && retDate === thisRet.slice(0, 10)
    ? 'this'
    : depDate === nextDep.slice(0, 10) && retDate === nextRet.slice(0, 10)
    ? 'next'
    : 'custom';

  const modify = (patch: Partial<UserConstraints>) => {
    setError('');
    setInputs(old => ({ ...old, ...patch }));
  };

  const applyWeekendOffset = (offsetWeeks: 0 | 1) => {
    const [satDep, sunRet] = upcomingWeekend(Date.now(), offsetWeeks);
    setShowCalendar(false);
    modify({
      departureDateTime: `${satDep.slice(0, 10)}T${depTime}`,
      returnDeadlineDateTime: `${sunRet.slice(0, 10)}T${retTime}`,
    });
  };

  const handleDateChange = (departure: string, returnDeadline: string) => {
    modify({
      departureDateTime: departure,
      returnDeadlineDateTime: returnDeadline,
    });
  };

  const updatePartySize = (nextSize: number) => {
    const clamped = Math.max(1, nextSize);
    modify({
      partySize: clamped,
      planningMode: derivePlanningModeFromPartySize(clamped),
    });
  };

  const proceed = () => {
    try {
      validatePlanConstraints(inputs);
      setError('');
      nav('/compare');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid trip dates');
    }
  };

  const returnTimeOptions = useMemo(
    () => buildReturnTimeOptions(inputs.returnDeadlineDateTime),
    [inputs.returnDeadlineDateTime]
  );

  const exampleTripUrl = useMemo(() => buildExampleTripPath(), []);

  const roomCount = Math.ceil(inputs.partySize / 2);
  const vehicleCount = inputs.partySize <= 6 ? 1 : Math.ceil(inputs.partySize / 5);
  const vehicleWord = vehicleCount === 1 ? 'car' : 'cars';
  const roomWord = roomCount === 1 ? 'room' : 'rooms';

  return (
    <section className="relative mx-auto w-full max-w-5xl min-w-0 -mt-2 sm:mt-0 space-y-5 sm:space-y-8">
      <div className="space-y-4 lg:flex lg:items-start lg:justify-center lg:gap-10 lg:space-y-0">
      <div className="mx-auto w-full max-w-xl space-y-2.5 sm:space-y-4 lg:mx-0 lg:max-w-[544px]">
        <HomeHeroScene variant="band" className="block !mb-1 lg:hidden" />
        <p className="type-body font-medium text-ink-soft text-center leading-snug lg:text-left">
          Check your weekend road trip before you go.
        </p>

        <div className="rounded-2xl border border-border bg-white p-4 sm:p-7 shadow-sm space-y-3 sm:space-y-5">
        <div className="space-y-1.5 sm:space-y-2">
          <h1 className="type-display text-ink text-balance">Will you be back by Sunday?</h1>
          <p className="type-body text-ink-soft leading-snug text-pretty">
            Tell us when you leave and when you must be home. @48 checks the drive, a 20% traffic cushion and opening hours where known, before you go.
          </p>
        </div>

        {error && (
          <div
            className="rounded-xl bg-verdict-blocker-bg p-3 border border-verdict-blocker-border type-secondary text-verdict-blocker"
            role="alert"
          >
            {error}
          </div>
        )}

        {/* Row 1: WHEN */}
        <div className="space-y-1.5">
          <div className="type-label font-semibold uppercase tracking-wider text-muted">
            When
          </div>
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => applyWeekendOffset(0)}
              className={`min-h-[44px] whitespace-nowrap rounded-xl border px-1.5 sm:px-2 py-2 type-label sm:type-body font-semibold transition-colors cursor-pointer ${
                whenPreset === 'this'
                  ? 'bg-brand-strong text-white border-brand-strong'
                  : 'bg-white text-ink border-border-strong hover:bg-surface-peach'
              }`}
            >
              This weekend
            </button>
            <button
              type="button"
              onClick={() => applyWeekendOffset(1)}
              className={`min-h-[44px] whitespace-nowrap rounded-xl border px-1.5 sm:px-2 py-2 type-label sm:type-body font-semibold transition-colors cursor-pointer ${
                whenPreset === 'next'
                  ? 'bg-brand-strong text-white border-brand-strong'
                  : 'bg-white text-ink border-border-strong hover:bg-surface-peach'
              }`}
            >
              Next weekend
            </button>
            <button
              type="button"
              aria-expanded={showCalendar}
              onClick={() => setShowCalendar(v => !v)}
              className={`min-h-[44px] whitespace-nowrap rounded-xl border px-1.5 sm:px-2 py-2 type-label sm:type-body font-semibold transition-colors cursor-pointer ${
                whenPreset === 'custom'
                  ? 'bg-brand-strong text-white border-brand-strong'
                  : 'bg-white text-ink border-border-strong hover:bg-surface-peach'
              }`}
            >
              Pick dates
            </button>
          </div>

          {showCalendar && (
            <div className="min-[360px]:-mx-3 sm:mx-0 pt-1">
              <MonthCalendarPicker
                departureDateTime={inputs.departureDateTime}
                returnDeadlineDateTime={inputs.returnDeadlineDateTime}
                onChange={handleDateChange}
                hideTimeControls
              />
            </div>
          )}
        </div>

        {/* Row 2: WHO */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div>
            <div className="type-label font-semibold uppercase tracking-wider text-muted">
              Who
            </div>
            <div className="type-body text-ink mt-0.5">
              <span className="type-num">{inputs.partySize}</span>{' '}
              <span className="font-semibold">{inputs.partySize === 1 ? 'traveler' : 'travelers'}</span>{' '}
              <span className="type-secondary text-muted">
                · <span className="type-num">{vehicleCount}</span> {vehicleWord} ·{' '}
                <span className="type-num">{roomCount}</span> {roomWord}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <TactileButton
              variant="secondary"
              size="sm"
              touchTarget="min-44"
              aria-label="Decrease group size"
              disabled={inputs.partySize <= 1}
              onClick={() => updatePartySize(inputs.partySize - 1)}
              className="min-w-[44px] !px-0 !rounded-xl !border-b !shadow-none active:!translate-y-0 hover:!bg-surface-peach !text-base"
            >
              −
            </TactileButton>
            <span className="type-num type-body text-ink min-w-[24px] text-center">
              {inputs.partySize}
            </span>
            <TactileButton
              variant="secondary"
              size="sm"
              touchTarget="min-44"
              aria-label="Increase group size"
              onClick={() => updatePartySize(inputs.partySize + 1)}
              className="min-w-[44px] !px-0 !rounded-xl !border-b !shadow-none active:!translate-y-0 hover:!bg-surface-peach !text-base"
            >
              +
            </TactileButton>
          </div>
        </div>

        {/* Row 3: RETURN HOME BY (IST) */}
        <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
          <label
            htmlFor="plan-return-by"
            className="type-label font-semibold uppercase tracking-wider text-muted"
          >
            Return home by (IST)
          </label>
          <select
            id="plan-return-by"
            value={retTime}
            onChange={e =>
              modify({ returnDeadlineDateTime: `${retDate}T${e.target.value}` })
            }
            className="min-h-[44px] rounded-xl border border-border-strong bg-white px-3 py-2 text-base font-semibold tabular-nums text-ink hover:bg-surface-peach transition-colors cursor-pointer focus:border-brand-strong"
          >
            {returnTimeOptions.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Collapsed Adjust details */}
        <div className="border-t border-border pt-2">
          <button
            type="button"
            aria-expanded={showAdjustDetails}
            onClick={() => setShowAdjustDetails(v => !v)}
            className="flex w-full min-h-[44px] items-center justify-between gap-2 text-left type-body font-semibold text-ink hover:text-brand-strong transition-colors cursor-pointer"
          >
            <span className="flex min-w-0 flex-col sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-1">
              Adjust details{' '}
              <span className="type-secondary font-normal text-muted whitespace-nowrap">
                (leave <span className="type-num">{format12HourTime(depTime)}</span> · budget{' '}
                <span className="type-num">
                  ₹{inputs.perPersonBudgetINR.toLocaleString('en-IN')}
                </span>
                /person)
              </span>
            </span>
            {showAdjustDetails ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} aria-hidden="true" />
            )}
          </button>

          {showAdjustDetails && (
            <div className="mt-2 rounded-xl border border-border bg-surface-peach p-3.5 space-y-3">
              <div>
                <div className="type-label font-semibold uppercase tracking-wider text-muted">
                  Departure time (IST)
                </div>
                <div className="flex flex-wrap gap-2 mt-1.5">
                  {DEP_TIME_PRESETS.map(preset => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => modify({ departureDateTime: `${depDate}T${preset}` })}
                      className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 py-2 type-label type-num transition-colors cursor-pointer ${
                        depTime === preset
                          ? 'bg-brand-strong text-white border-brand-strong'
                          : 'bg-white text-ink border-border-strong hover:bg-surface-cream'
                      }`}
                    >
                      {format12HourTime(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="plan-budget-input"
                  className="block type-label font-semibold uppercase tracking-wider text-muted"
                >
                  Budget per person (fuel, stay &amp; tickets)
                </label>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  {BUDGET_PRESETS.map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => modify({ perPersonBudgetINR: amt })}
                      className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 py-2 type-label type-num transition-colors cursor-pointer ${
                        inputs.perPersonBudgetINR === amt
                          ? 'bg-brand-strong text-white border-brand-strong'
                          : 'bg-white text-ink border-border-strong hover:bg-surface-cream'
                      }`}
                    >
                      ₹{amt.toLocaleString('en-IN')}
                    </button>
                  ))}
                  <input
                    id="plan-budget-input"
                    type="number"
                    min={0}
                    step={500}
                    value={inputs.perPersonBudgetINR}
                    onChange={e => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val) && val >= 0) {
                        modify({ perPersonBudgetINR: Math.round(val) });
                      }
                    }}
                    aria-label="Custom budget per person in INR"
                    className="min-h-[44px] w-24 rounded-xl border border-border-strong bg-white px-2.5 py-2 text-base type-num text-ink focus:border-brand-strong"
                  />
                </div>
              </div>

              <p className="type-secondary text-muted">
                Start point: MG Road, Bengaluru (+20% traffic cushion included; no GPS).
              </p>
            </div>
          )}
        </div>

        {/* ONE Primary Button */}
        <TactileButton
          variant="primary"
          size="lg"
          touchTarget="min-44"
          fullWidth
          onClick={proceed}
        >
          See results →
        </TactileButton>

        {/* Quiet Example Link + Trust Line */}
        <div className="flex flex-col items-center gap-0.5 pt-0.5">
          <Link
            to={exampleTripUrl}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-3 type-body font-semibold text-brand-strong hover:text-brand-strong-hover underline"
          >
            See an example trip
          </Link>
          <p className="type-label text-muted">No account required · Free</p>
        </div>
      </div>
      </div>

      <div className="lg:mt-[37px]">
        <HomePhotoCollage />
        <HomeHeroScene variant="panel" className="mt-3 hidden lg:block" />
      </div>
      </div>

      <ul
        data-home-steps
        className="mx-auto w-full max-w-xl lg:max-w-[984px] border-t border-border pt-5 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6 list-none p-0"
      >
        <li className="space-y-1 border-l-2 border-border-strong pl-3.5">
          <p className="type-body font-semibold text-ink">Set your window.</p>
          <p className="type-secondary text-muted leading-relaxed">
            Pick when you leave and when you must be home.
          </p>
        </li>
        <li className="space-y-1 border-l-2 border-border-strong pl-3.5">
          <p className="type-body font-semibold text-ink">See what fits.</p>
          <p className="type-secondary text-muted leading-relaxed">
            Each place gets an honest verdict: Comfortable, Tight Schedule or Not Recommended.
          </p>
        </li>
        <li className="space-y-1 border-l-2 border-border-strong pl-3.5">
          <p className="type-body font-semibold text-ink">Plan the day.</p>
          <p className="type-secondary text-muted leading-relaxed">
            Add stops, change how long you stay, and share the link. No account needed.
          </p>
        </li>
      </ul>
    </section>
  );
}
