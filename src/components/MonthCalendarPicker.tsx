import { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Flag, Navigation, TriangleAlert } from 'lucide-react';
import { getCalendarDaysCount } from '../engine/scheduler';
import { formatReadableDateWithYear } from '../utils/formatters';
import TactileButton from './ui/TactileButton';

interface MonthCalendarPickerProps {
  departureDateTime: string; // YYYY-MM-DDTHH:mm
  returnDeadlineDateTime: string; // YYYY-MM-DDTHH:mm
  onChange: (departure: string, returnDeadline: string) => void;
  hideTimeControls?: boolean;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatCalendarDayAriaLabel(
  dateStr: string,
  dayNumber: number,
  isDeparture: boolean,
  isReturn: boolean
): string {
  const [y, m] = dateStr.split('-').map(Number);
  const weekday = WEEKDAYS_LONG[new Date(`${dateStr}T12:00:00Z`).getUTCDay()];
  const base = `${weekday} ${dayNumber} ${MONTH_NAMES[m - 1]} ${y}`;
  if (isDeparture && isReturn) return `${base}, Same-day departure and return`;
  if (isDeparture) return `${base}, Departure`;
  if (isReturn) return `${base}, Return`;
  return base;
}

const TIME_PRESETS_DEP = ['06:00', '07:00', '08:00', '09:00', '10:00', '14:00'];
const TIME_PRESETS_RET = ['18:00', '19:30', '20:30', '21:30', '22:30', '23:30'];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export default function MonthCalendarPicker({
  departureDateTime,
  returnDeadlineDateTime,
  onChange,
  hideTimeControls = false,
}: MonthCalendarPickerProps) {
  const currentDepDate = departureDateTime.slice(0, 10);
  const currentDepTime = departureDateTime.slice(11, 16) || '08:00';
  const currentRetDate = returnDeadlineDateTime.slice(0, 10);
  const currentRetTime = returnDeadlineDateTime.slice(11, 16) || '20:30';

  // Active month view initialized from current departure date or today
  const initDate = currentDepDate ? new Date(currentDepDate) : new Date();
  const [viewYear, setViewYear] = useState(initDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initDate.getMonth()); // 0-indexed

  // Navigation handlers
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  const handleQuickWeekendPreset = (offsetWeeks = 0) => {
    // Find next Saturday
    const now = new Date();
    const currentDay = now.getDay();
    const daysUntilSaturday = ((6 - currentDay + 7) % 7) + offsetWeeks * 7;
    const sat = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (daysUntilSaturday === 0 ? 7 : daysUntilSaturday));
    const sun = new Date(sat.getFullYear(), sat.getMonth(), sat.getDate() + 1);

    const satStr = `${sat.getFullYear()}-${pad2(sat.getMonth() + 1)}-${pad2(sat.getDate())}`;
    const sunStr = `${sun.getFullYear()}-${pad2(sun.getMonth() + 1)}-${pad2(sun.getDate())}`;

    setViewYear(sat.getFullYear());
    setViewMonth(sat.getMonth());
    onChange(`${satStr}T${currentDepTime}`, `${sunStr}T${currentRetTime}`);
  };

  // Calendar cells generation for viewMonth
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const lastDayOfMonth = new Date(viewYear, viewMonth + 1, 0);
    const totalDays = lastDayOfMonth.getDate();

    // Monday as index 0: JS getDay(): 0 is Sun, 1 is Mon...
    let startingDayOfWeek = firstDayOfMonth.getDay() - 1;
    if (startingDayOfWeek === -1) startingDayOfWeek = 6; // Sunday is 6th position

    const days: Array<{
      dateStr: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isWeekend: boolean; // Fri, Sat, Sun
      isSaturdayOrSunday: boolean;
      isDeparture: boolean;
      isReturn: boolean;
      isInRange: boolean;
    }> = [];

    // Blank cells before month start
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push({
        dateStr: `prev-${i}`,
        dayNumber: 0,
        isCurrentMonth: false,
        isWeekend: false,
        isSaturdayOrSunday: false,
        isDeparture: false,
        isReturn: false,
        isInRange: false,
      });
    }

    // Days in current month
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(d)}`;
      const dayDate = new Date(viewYear, viewMonth, d);
      const dayOfWeek = dayDate.getDay(); // 0 is Sun, 5 is Fri, 6 is Sat
      const isWeekend = dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0;
      const isSaturdayOrSunday = dayOfWeek === 6 || dayOfWeek === 0;

      const isDeparture = dateStr === currentDepDate;
      const isReturn = dateStr === currentRetDate;
      const isInRange = Boolean(
        currentDepDate &&
        currentRetDate &&
        dateStr > currentDepDate &&
        dateStr < currentRetDate
      );

      days.push({
        dateStr,
        dayNumber: d,
        isCurrentMonth: true,
        isWeekend,
        isSaturdayOrSunday,
        isDeparture,
        isReturn,
        isInRange,
      });
    }

    return days;
  }, [viewYear, viewMonth, currentDepDate, currentRetDate]);

  // Handle cell click
  const handleDateClick = (dateStr: string) => {
    // If clicking before departure, or if range is already completed, start new range
    if (!currentDepDate || (currentDepDate && currentRetDate && currentDepDate !== currentRetDate)) {
      onChange(`${dateStr}T${currentDepTime}`, `${dateStr}T${currentRetTime}`);
      return;
    }

    // If only departure was set (or departure == return)
    if (dateStr < currentDepDate) {
      // User clicked an earlier date: make it the new departure
      onChange(`${dateStr}T${currentDepTime}`, `${dateStr}T${currentRetTime}`);
    } else {
      // User clicked same day or later date
      // Check 1 to 4 calendar days
      const daysCount = getCalendarDaysCount(
        `${currentDepDate}T${currentDepTime}`,
        `${dateStr}T${currentRetTime}`
      );
      if (daysCount > 4) {
        // Clamp to max 4 calendar days (3 nights)
        const depD = new Date(currentDepDate);
        depD.setDate(depD.getDate() + 3);
        const maxRetStr = `${depD.getFullYear()}-${pad2(depD.getMonth() + 1)}-${pad2(depD.getDate())}`;
        onChange(`${currentDepDate}T${currentDepTime}`, `${maxRetStr}T${currentRetTime}`);
      } else {
        onChange(`${currentDepDate}T${currentDepTime}`, `${dateStr}T${currentRetTime}`);
      }
    }
  };

  const handleDepTimeChange = (t: string) => {
    onChange(`${currentDepDate}T${t}`, `${currentRetDate}T${currentRetTime}`);
  };

  const handleRetTimeChange = (t: string) => {
    onChange(`${currentDepDate}T${currentDepTime}`, `${currentRetDate}T${t}`);
  };

  // Calendar days count & verification
  const calendarDaysCount = getCalendarDaysCount(departureDateTime, returnDeadlineDateTime);
  const isOrderValid = returnDeadlineDateTime > departureDateTime;

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-white px-1.5 py-3 sm:p-4 text-ink shadow-xs">
      {/* Calendar Header with Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-border px-1">
        <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
          <TactileButton
            variant="secondary"
            size="sm"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            title="Previous month"
            className="min-w-[44px] !px-2.5 !py-1"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          </TactileButton>

          <span className="type-title tracking-tight text-ink flex-1 sm:flex-none text-center sm:min-w-[140px]">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>

          <TactileButton
            variant="secondary"
            size="sm"
            onClick={handleNextMonth}
            aria-label="Next month"
            title="Next month"
            className="min-w-[44px] !px-2.5 !py-1"
          >
            <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          </TactileButton>
        </div>

        {/* Quick Presets */}
        {!hideTimeControls && (
          <div className="flex items-center justify-center gap-1.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => handleQuickWeekendPreset(0)}
              className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center text-center rounded-lg border border-border-strong bg-surface-peach px-3 py-2 type-label font-semibold text-brand-strong hover:bg-surface-peach-strong transition-colors cursor-pointer"
            >
              This Weekend
            </button>
            <button
              type="button"
              onClick={() => handleQuickWeekendPreset(1)}
              className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center text-center rounded-lg border border-border-strong bg-surface-peach px-3 py-2 type-label font-semibold text-ink hover:bg-surface-peach-strong transition-colors cursor-pointer"
            >
              Next Weekend
            </button>
          </div>
        )}
      </div>

      {/* Weekday Labels (Mon - Sun, with Fri/Sat/Sun highlighted) */}
      <div className="grid grid-cols-7 gap-[1px] sm:gap-1.5 text-center">
        {WEEKDAYS.map((wd, i) => {
          const isWeekendHeader = i >= 4; // Fri, Sat, Sun
          return (
            <div
              key={wd}
              className={`py-1 type-label font-semibold uppercase tracking-wider rounded ${
                isWeekendHeader
                  ? 'text-brand-strong bg-surface-peach'
                  : 'text-muted'
              }`}
            >
              {wd}
            </div>
          );
        })}
      </div>

      {/* Calendar Days Grid (>= 44x44 actual boxes at 360/375/390; 320px fits cleanly without overflow) */}
      <div className="grid grid-cols-7 gap-[1px] sm:gap-1.5" role="group" aria-label="Month dates">
        {calendarDays.map((cell, idx) => {
          if (!cell.isCurrentMonth) {
            return (
              <div
                key={`empty-${idx}`}
                className="min-h-[44px] rounded-xl bg-transparent pointer-events-none"
              />
            );
          }

          const isSelectedEndpoint = cell.isDeparture || cell.isReturn;

          return (
            <button
              key={cell.dateStr}
              type="button"
              onClick={() => handleDateClick(cell.dateStr)}
              className={`relative min-h-[44px] min-[360px]:min-w-[44px] min-w-0 w-full flex flex-col items-center justify-center rounded-lg sm:rounded-xl p-0.5 sm:p-1 type-label font-medium transition-all cursor-pointer ${
                cell.isDeparture && cell.isReturn
                  ? 'bg-brand-strong text-white shadow-sm ring-1 sm:ring-2 ring-brand-depth'
                  : cell.isDeparture
                  ? 'bg-brand-strong text-white shadow-sm ring-1 sm:ring-2 ring-brand'
                  : cell.isReturn
                  ? 'bg-ink text-white shadow-sm ring-1 sm:ring-2 ring-ink'
                  : cell.isInRange
                  ? 'bg-surface-peach text-brand-strong border-y border-border-strong rounded-none first-of-type:rounded-l-lg last-of-type:rounded-r-lg sm:first-of-type:rounded-l-xl sm:last-of-type:rounded-r-xl font-semibold'
                  : cell.isSaturdayOrSunday
                  ? 'bg-surface-peach text-ink hover:bg-surface-peach-strong/60 border border-border-strong'
                  : cell.isWeekend
                  ? 'bg-surface-cream text-ink hover:bg-surface-peach-strong/40 border border-dashed border-border-strong'
                  : 'bg-white text-muted hover:bg-surface-peach border border-border-strong'
              }`}
              aria-label={formatCalendarDayAriaLabel(
                cell.dateStr,
                cell.dayNumber,
                cell.isDeparture,
                cell.isReturn
              )}
            >
              <span className={`type-label leading-none ${isSelectedEndpoint ? 'type-num font-bold' : 'type-num font-bold'}`}>
                {cell.dayNumber}
              </span>

              {/* Status Pill on Selected Days (rendered via CSS content so accessible DOM text stays solely the dayNumber) */}
              {cell.isDeparture && cell.isReturn ? (
                <span aria-hidden="true" className="type-label leading-none font-semibold text-white uppercase tracking-tighter after:content-['1-Day']" />
              ) : cell.isDeparture ? (
                <span aria-hidden="true" className="type-label leading-none font-semibold text-white uppercase tracking-tighter after:content-['Dep']" />
              ) : cell.isReturn ? (
                <span aria-hidden="true" className="type-label leading-none font-semibold text-white uppercase tracking-tighter after:content-['Ret']" />
              ) : cell.isSaturdayOrSunday ? (
                <span aria-hidden="true" className="type-label leading-none font-medium text-brand-strong hidden sm:inline sm:after:content-['Wknd']" />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Selected Trip Window Summary & Time Selectors (kept intact when hideTimeControls is false) */}
      {!hideTimeControls && (
        <div className="rounded-2xl border border-border bg-surface-peach p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="type-label font-semibold uppercase tracking-wider text-muted">
                Trip Window:
              </span>
              <span className="rounded-lg bg-surface-peach border border-border px-2.5 py-0.5 type-label type-num font-bold text-brand-strong">
                {calendarDaysCount} {calendarDaysCount === 1 ? 'Calendar Day' : 'Calendar Days'}
              </span>
            </div>

            <div className="type-label text-muted font-medium">
              Strict IST interpretation (Asia/Kolkata)
            </div>
          </div>

          {/* Departure & Return Controls */}
          <div className="grid sm:grid-cols-2 gap-3 type-label">
            {/* Departure */}
            <div className="rounded-xl bg-white p-3 border border-border space-y-1.5 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex items-start gap-1.5 font-semibold uppercase tracking-wider text-brand-strong">
                  <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" /> Departure Date &amp; Time
                </span>
                <span className="type-label type-num font-bold text-ink whitespace-nowrap shrink-0">
                  {formatReadableDateWithYear(departureDateTime)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <label htmlFor="dep-time-input" className="text-muted shrink-0 font-medium">
                    Time (IST):
                  </label>
                  <input
                    id="dep-time-input"
                    type="time"
                    value={currentDepTime}
                    onChange={e => handleDepTimeChange(e.target.value)}
                    className="rounded-lg border border-border-strong bg-surface-peach px-2 py-1 type-num font-bold text-ink focus:border-brand-strong"
                  />
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {TIME_PRESETS_DEP.slice(0, 3).map(preset => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleDepTimeChange(preset)}
                      className="group inline-flex items-center justify-center min-h-[44px] min-w-[44px] -my-2 cursor-pointer"
                    >
                      <span
                        className={`inline-flex items-center justify-center min-h-[24px] rounded px-2 py-0.5 type-label type-num font-bold transition-colors ${
                          currentDepTime === preset
                            ? 'bg-brand-strong text-white'
                            : 'bg-surface-peach text-ink border border-border-strong group-hover:bg-surface-peach-strong/60'
                        }`}
                      >
                        {preset}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Return Deadline */}
            <div className="rounded-xl bg-white p-3 border border-border space-y-1.5 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex items-start gap-1.5 font-semibold uppercase tracking-wider text-ink">
                  <Flag className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" /> Return Deadline (IST)
                </span>
                <span className="type-label type-num font-bold text-ink whitespace-nowrap shrink-0">
                  {formatReadableDateWithYear(returnDeadlineDateTime)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <label htmlFor="ret-time-input" className="text-muted shrink-0 font-medium">
                    Time (IST):
                  </label>
                  <input
                    id="ret-time-input"
                    type="time"
                    value={currentRetTime}
                    onChange={e => handleRetTimeChange(e.target.value)}
                    className="rounded-lg border border-border-strong bg-surface-peach px-2 py-1 type-num font-bold text-ink focus:border-brand-strong"
                  />
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {TIME_PRESETS_RET.slice(1, 4).map(preset => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleRetTimeChange(preset)}
                      className="group inline-flex items-center justify-center min-h-[44px] min-w-[44px] -my-2 cursor-pointer"
                    >
                      <span
                        className={`inline-flex items-center justify-center min-h-[24px] rounded px-2 py-0.5 type-label type-num font-bold transition-colors ${
                          currentRetTime === preset
                            ? 'bg-ink text-white'
                            : 'bg-surface-peach text-ink border border-border-strong group-hover:bg-surface-peach-strong/60'
                        }`}
                      >
                        {preset}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Validation indicator */}
          {!isOrderValid && (
            <div className="flex items-start gap-1.5 rounded-lg bg-verdict-blocker-bg p-2 type-label font-semibold text-verdict-blocker border border-verdict-blocker-border">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Return date and time must be strictly after departure date and time in IST.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
