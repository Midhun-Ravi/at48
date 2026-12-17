import type { OotyAttraction, OotyHoursWindow } from '../types';
import { formatReadableDate, formatTime12h, formatTripTimeText } from './formatters';

export const OOTY_NEAR_CLOSING_MARGIN_MINUTES = 30;

export type OotyHoursWarningStatus =
  | 'none'
  | 'near-closing'
  | 'after-closing'
  | 'before-opening'
  | 'sunday-split'
  | 'arrive-before'
  | 'check-locally'
  | 'access-unconfirmed';

export type OotyNoticeSeverity = 'warning' | 'info';

export interface OotyHoursNotice {
  code: Exclude<OotyHoursWarningStatus, 'none'>;
  severity: OotyNoticeSeverity;
  text: string;
}

export interface OotyHoursAssessment {
  status: OotyHoursWarningStatus;
  notices: OotyHoursNotice[];
  embedsFullHoursText: boolean;
}

/** Parse an HH:MM 24-hour string into minutes since 00:00. */
export function parseClockMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

/**
 * Derive weekday (0 = Sunday .. 6 = Saturday) purely from an IST YYYY-MM-DD date string,
 * independent of the user's browser or OS timezone.
 */
export function getWeekdayFromDateISO(dateISO: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateISO.trim());
  if (!match) return 1;
  const [, y, m, d] = match.map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
}

/** Select Mon–Sat or Sunday operating window for an Ooty attraction. */
export function getOotyHoursWindowForWeekday(
  hours: OotyAttraction['hours'],
  weekday: number
): OotyHoursWindow | undefined {
  if (hours.days === 'split') {
    return weekday === 0 ? hours.sunday : hours.monSat;
  }
  return hours.allDays;
}

/**
 * Derive a single muted unconfirmed-hours line from attraction data fields (12-hour lowercase).
 */
export function formatOotyCheckLocallyText(hours: OotyAttraction['hours']): string {
  const win = hours.days === 'split' ? hours.monSat : hours.allDays;
  const hoursSpan = win
    ? `${formatTime12h(win.openTime)} to ${formatTime12h(win.closeTime)}`
    : hours.displayText;
  const seenParts = formatReadableDate(hours.seenOn).split(' ');
  const seenLabel = seenParts.length >= 2 ? `${seenParts[seenParts.length - 1]} ${hours.seenOn.slice(0, 4)}` : hours.seenOn;
  const rawBody = (hours.hoursContext ?? hoursSpan).replace(/\{hours\}/g, hoursSpan);
  const body = formatTripTimeText(rawBody);
  return `Hours not confirmed: ${body} (seen ${seenLabel}, check locally)`;
}

/**
 * Pure UI-layer evaluation of Ooty attraction opening hours and policy notices.
 * Advisory only; never modifies scheduler feasibility or blocks user additions.
 */
export function evaluateOotyHoursWarning(
  attraction: Pick<OotyAttraction, 'hours' | 'mustArriveBefore' | 'accessRuleStatus' | 'accessNote'>,
  startHHMM: string,
  endHHMM: string,
  weekday: number
): OotyHoursAssessment {
  const notices: OotyHoursNotice[] = [];
  let timingStatus: OotyHoursWarningStatus = 'none';
  let embedsFullHoursText = false;
  let isLateArrivalCutoff = false;

  const win = getOotyHoursWindowForWeekday(attraction.hours, weekday);
  const startMin = parseClockMinutes(startHHMM);
  const endMinRaw = parseClockMinutes(endHHMM);

  if (attraction.mustArriveBefore && startMin !== null) {
    const cutoffMin = parseClockMinutes(attraction.mustArriveBefore);
    if (cutoffMin !== null) {
      isLateArrivalCutoff = startMin >= cutoffMin;
      const cutoff12h = formatTime12h(attraction.mustArriveBefore);
      notices.push({
        code: 'arrive-before',
        severity: isLateArrivalCutoff ? 'warning' : 'info',
        text: `Arrive before ${cutoff12h} (seen Dec 2026, check locally)`,
      });
    }
  }

  if (win && startMin !== null && endMinRaw !== null) {
    const endMin = endMinRaw < startMin ? endMinRaw + 24 * 60 : endMinRaw;
    const openMin = parseClockMinutes(win.openTime);
    const closeMin = parseClockMinutes(win.closeTime);

    if (openMin !== null && closeMin !== null) {
      const isNearOrAfterClosing =
        startMin >= closeMin ||
        endMin > closeMin ||
        closeMin - endMin <= OOTY_NEAR_CLOSING_MARGIN_MINUTES;

      if (attraction.hours.days === 'split' && weekday === 0) {
        if (isNearOrAfterClosing) {
          timingStatus = 'sunday-split';
          notices.push({
            code: 'sunday-split',
            severity: 'warning',
            text: `Sunday hours end earlier. May be closed or near closing. ${attraction.hours.displayText}`,
          });
          embedsFullHoursText = true;
        } else if (startMin < openMin) {
          timingStatus = 'before-opening';
          notices.push({
            code: 'before-opening',
            severity: 'warning',
            text: `May not be open yet. ${attraction.hours.displayText}`,
          });
          embedsFullHoursText = true;
        }
      } else if (startMin >= closeMin || endMin > closeMin) {
        timingStatus = 'after-closing';
        notices.push({
          code: 'after-closing',
          severity: 'warning',
          text: `May be closed or near closing. ${attraction.hours.displayText}`,
        });
        embedsFullHoursText = true;
      } else if (closeMin - endMin <= OOTY_NEAR_CLOSING_MARGIN_MINUTES) {
        timingStatus = 'near-closing';
        notices.push({
          code: 'near-closing',
          severity: 'warning',
          text: `May be closed or near closing. ${attraction.hours.displayText}`,
        });
        embedsFullHoursText = true;
      } else if (startMin < openMin) {
        timingStatus = 'before-opening';
        notices.push({
          code: 'before-opening',
          severity: 'warning',
          text: `May not be open yet. ${attraction.hours.displayText}`,
        });
        embedsFullHoursText = true;
      }
    }
  }

  if (attraction.accessRuleStatus === 'unconfirmed') {
    notices.push({
      code: 'access-unconfirmed',
      severity: 'warning',
      text: 'Check access rules before you go',
    });
  }

  if (attraction.hours.checkLocally && attraction.hours.hoursContext) {
    notices.push({
      code: 'check-locally',
      severity: 'info',
      text: formatOotyCheckLocallyText(attraction.hours),
    });
    embedsFullHoursText = true;
  }

  let status: OotyHoursWarningStatus = 'none';
  if (isLateArrivalCutoff) {
    status = 'arrive-before';
  } else if (timingStatus !== 'none') {
    status = timingStatus;
  } else {
    const firstWarning = notices.find(n => n.severity === 'warning');
    if (firstWarning) {
      status = firstWarning.code;
    } else if (notices.length > 0) {
      status = notices[0].code;
    }
  }

  return {
    status,
    notices,
    embedsFullHoursText,
  };
}

/**
 * Convenience wrapper for YYYY-MM-DDTHH:mm IST timeline/review entry timestamps.
 */
export function getOotyEntryHoursAssessment(
  attraction: Pick<OotyAttraction, 'hours' | 'mustArriveBefore' | 'accessRuleStatus' | 'accessNote'>,
  startTimeISO: string,
  endTimeISO: string
): OotyHoursAssessment {
  const weekday = getWeekdayFromDateISO(startTimeISO.slice(0, 10));
  return evaluateOotyHoursWarning(
    attraction,
    startTimeISO.slice(11, 16),
    endTimeISO.slice(11, 16),
    weekday
  );
}
