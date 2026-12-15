import { getPitstop } from '../data/pitstops.js';
import type { Destination, FeasibilityResult, UserConstraints } from '../types';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Format minutes into a human-readable duration (e.g. 135 -> "2h 15m", 45 -> "45m", 120 -> "2h").
 * If signed is true, prefixes positive numbers with "+".
 */
export function formatDuration(minutes: number, signed = false): string {
  const rounded = Math.round(minutes);
  if (rounded === 0) return signed ? '+0m' : '0m';

  const abs = Math.abs(rounded);
  const h = Math.floor(abs / 60);
  const m = abs % 60;

  let body = '';
  if (h > 0 && m > 0) body = `${h}h ${m}m`;
  else if (h > 0) body = `${h}h`;
  else body = `${m}m`;

  if (rounded < 0) return `-${body}`;
  if (signed && rounded > 0) return `+${body}`;
  return body;
}

interface ParsedDateTime {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  dayOfWeek: string;
  monthName: string;
}

/**
 * Parses YYYY-MM-DD or YYYY-MM-DDTHH:mm strictly in IST wall-clock.
 * Device timezone independent.
 */
function parseISTString(isoString: string): ParsedDateTime {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(isoString);
  if (!dateMatch) {
    throw new Error(`Invalid IST date/time format: "${isoString}"`);
  }
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = dateMatch[4] !== undefined ? Number(dateMatch[4]) : 0;
  const minute = dateMatch[5] !== undefined ? Number(dateMatch[5]) : 0;

  const dayIndex = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return {
    year,
    month,
    day,
    hour,
    minute,
    dayOfWeek: DAY_NAMES[dayIndex],
    monthName: MONTH_NAMES[month - 1] ?? '',
  };
}

/**
 * Formats a count with singular/plural noun ("1 room", "2 rooms").
 */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/**
 * Formats a time ("08:00", "20:30") or ISO datetime ("2026-12-12T08:00") into lowercase 12-hour format ("8:00 am", "8:30 pm").
 */
export function formatTime12h(isoOrTime: string): string {
  const timeMatch = /(?:^|T)(\d{1,2}):(\d{2})/.exec(isoOrTime.trim());
  if (!timeMatch) return isoOrTime;
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return isoOrTime;
  const ampm = hour >= 12 ? 'pm' : 'am';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${ampm}`;
}

/**
 * Formats an HH:MM string into lowercase 12-hour time ("8:00 am", "8:30 pm"), delegating to formatTime12h.
 */
export function format12HourTime(hhmm: string): string {
  return formatTime12h(hhmm);
}

/**
 * Formats start–end into compact 12-hour range ("2:45–5:15 pm" or "11:30 am–1:00 pm").
 */
export function formatTimeRange12h(startIso: string, endIso: string): string {
  const start = formatTime12h(startIso);
  const end = formatTime12h(endIso);
  const [sTime, sMer] = start.split(' ');
  const [eTime, eMer] = end.split(' ');
  if (sMer && eMer && sMer === eMer) {
    return `${sTime}–${eTime} ${eMer}`;
  }
  return `${start}–${end}`;
}

/**
 * Converts embedded 24-hour HH:MM timestamps in engine rationale strings into consistent 12-hour format ("9:00 pm").
 */
export function formatInlineTimes12h(text: string): string {
  return text.replace(/\b(\d{2}):(\d{2})\b/g, (_m, hh, mm) => formatTime12h(`${hh}:${mm}`));
}

/**
 * Formats embedded times cleanly into lowercase 12-hour format without "IST" suffix for Trip views.
 */
export function formatTripTimeText(text: string): string {
  const withReadableIso = text.replace(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}\b/g, iso =>
    formatReadableDateTime12h(iso)
  );
  return formatInlineTimes12h(withReadableIso)
    .replace(/\b(1[0-2]|[1-9])\s+(AM|PM)\b/g, (_m, h, mer) => `${h}:00 ${mer.toLowerCase()}`)
    .replace(/\s*\bIST\b/g, '');
}

/**
 * Formats YYYY-MM-DDTHH:mm into "Sat, 24 Oct, 8:30 am" (IST, 12-hour single format).
 */
export function formatReadableDateTime12h(isoString: string): string {
  const p = parseISTString(isoString);
  return `${p.dayOfWeek}, ${p.day} ${p.monthName}, ${formatTime12h(isoString)}`;
}

/**
 * Formats YYYY-MM-DDTHH:mm into "Sat, 24 Oct, 08:30 AM" (IST).
 */
export function formatReadableDateTime(isoString: string): string {
  const p = parseISTString(isoString);
  const ampm = p.hour >= 12 ? 'PM' : 'AM';
  const hour12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  const minuteStr = String(p.minute).padStart(2, '0');
  const hourStr = String(hour12).padStart(2, '0');
  return `${p.dayOfWeek}, ${p.day} ${p.monthName}, ${hourStr}:${minuteStr} ${ampm}`;
}

/**
 * Formats YYYY-MM-DD into "Sat, 24 Oct".
 */
export function formatReadableDate(isoString: string): string {
  const p = parseISTString(isoString);
  return `${p.dayOfWeek}, ${p.day} ${p.monthName}`;
}

/**
 * Formats YYYY-MM-DD or YYYY-MM-DDTHH:mm into "Sat 5 Dec 2026" (IST display-only).
 */
export function formatReadableDateWithYear(isoString: string): string {
  const p = parseISTString(isoString);
  return `${p.dayOfWeek} ${p.day} ${p.monthName} ${p.year}`;
}

/**
 * Formats time portion into "08:30 AM".
 */
export function formatTimelineTime(isoString: string): string {
  const p = parseISTString(isoString);
  const ampm = p.hour >= 12 ? 'PM' : 'AM';
  const hour12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  const minuteStr = String(p.minute).padStart(2, '0');
  const hourStr = String(hour12).padStart(2, '0');
  return `${hourStr}:${minuteStr} ${ampm}`;
}

export interface TripSummaryParams {
  destination: Destination;
  inputs: UserConstraints;
  result: FeasibilityResult;
  originUrl?: string;
}

/**
 * Builds a dynamic, accurate WhatsApp and clipboard summary from scheduler outputs.
 * Never uses mock data or static placeholder values.
 */
export function buildTripSummaryText({
  destination,
  inputs,
  result,
  originUrl,
}: TripSummaryParams): string {
  const totalDriveMinutes = result.outboundDriveMinutes + result.inboundDriveMinutes;
  const lines: (string | null)[] = [
    `*@48 — The Weekend Reality Checker*`,
    inputs.organizerName ? `*Trip Organizer:* ${inputs.organizerName}` : null,
    `*Destination:* ${destination.name} (${destination.routeName})`,
    `*Feasibility Verdict:* ${result.rating}`,
    `${result.ratingExplanation}`,
    ``,
    `🗓 *Trip Window (IST):*`,
    `• Departure: ${formatReadableDateTime(inputs.departureDateTime)}`,
    `• Return Deadline: ${formatReadableDateTime(inputs.returnDeadlineDateTime)}`,
    `• Expected Home: ${formatReadableDateTime(result.homeArrivalTime)}`,
    ``,
    `⏱ *Key Metrics:*`,
    `• Usable Destination Free Time: ${formatDuration(result.destinationSlackMinutes)}`,
    `• Return Deadline Margin: ${formatDuration(result.returnDeadlineMarginMinutes, true)}`,
    `• Round-trip Driving: ${formatDuration(totalDriveMinutes)} (contingency included)`,
    `• Travel Pace: ${inputs.pace.toUpperCase()}`,
    ``,
    `💰 *Estimated Budget:*`,
    `• Cost per person: ₹${result.estimatedCostPerPersonINR.toLocaleString('en-IN')}`,
    `• Total estimated for party of ${inputs.partySize}: ₹${result.estimatedTripTotalINR.toLocaleString('en-IN')}`,
    result.isBudgetExceeded
      ? `⚠️ Note: Estimated cost exceeds declared budget of ₹${inputs.perPersonBudgetINR.toLocaleString('en-IN')}/person.`
      : `✓ Within declared budget of ₹${inputs.perPersonBudgetINR.toLocaleString('en-IN')}/person.`,
  ];

  // Optional adjustments
  const adjustments: string[] = [];
  if (inputs.drivingAdjustmentMinutes !== 0) {
    adjustments.push(`Origin drive adjustment: ${formatDuration(inputs.drivingAdjustmentMinutes, true)}`);
  }
  if (inputs.simulateDelayMinutes > 0) {
    adjustments.push(`Simulating +${inputs.simulateDelayMinutes}m outbound delay`);
  }
  if (inputs.disabledActivityIds.length > 0) {
    const disabledNames = destination.activities
      .filter(a => inputs.disabledActivityIds.includes(a.id))
      .map(a => a.name);
    if (disabledNames.length > 0) {
      adjustments.push(`Skipped optional activities: ${disabledNames.join(', ')}`);
    }
  }
  if (inputs.selectedPitstopIds && inputs.selectedPitstopIds.length > 0) {
    const stopNames = inputs.selectedPitstopIds
      .map(id => getPitstop(id)?.shortName ?? id)
      .join(', ');
    adjustments.push(`Highway pitstop: ${stopNames}`);
  }

  if (adjustments.length > 0) {
    lines.push(``, `⚙️ *Trip Adjustments:*`, ...adjustments.map(a => `• ${a}`));
  }

  // Key Timeline Itinerary (Dynamic for 1 to 4 days)
  const daysInTimeline = Array.from(new Set(result.timeline.map(t => t.day))).sort((a, b) => a - b);
  lines.push(``, `📍 *Itinerary Highlights:*`);
  for (const d of daysInTimeline) {
    const dayItems = result.timeline.filter(t => t.day === d && t.category !== 'REST');
    if (dayItems.length > 0) {
      lines.push(`*Day ${d}:*`);
      for (const item of dayItems) {
        lines.push(`• ${formatTimelineTime(item.startTime)} - ${formatTimelineTime(item.endTime)}: ${item.label}`);
      }
    }
  }

  // Warnings / Advisories
  if (result.violations.length > 0) {
    lines.push(``, `⚠️ *Advisories & Constraints:*`);
    for (const v of result.violations) {
      lines.push(`• [${v.severity}] ${v.message}`);
    }
  }

  // Disclaimers & Link
  const link = originUrl || (typeof window !== 'undefined' ? window.location.origin : 'https://at48.vercel.app');
  lines.push(
    ``,
    `ℹ️ _Planning estimates only. Verify live route and attraction hours before departing._`,
    `Plan link: ${link}`
  );

  return lines.filter((l): l is string => l !== null).join('\n');
}

/**
 * Builds standard WhatsApp Web / mobile share link with encoded summary text.
 */
export function buildWhatsAppShareUrl(summaryText: string): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(summaryText)}`;
}

export interface CostComponentBreakdown {
  numNights: number;
  rooms: number;
  vehicles: number;
  fuelINR: number;
  tollsINR: number;
  stayINR: number;
}

/**
 * Mirrors scheduler.ts stay/vehicle scaling for display rows on Compare & Review.
 */
export function computeCostComponentBreakdown(
  destination: Pick<
    Destination,
    'approximateRoundTripFuelINR' | 'approximateRoundTripTollsINR' | 'approximateOneNightStayINR'
  >,
  partySize: number,
  numDays: number
): CostComponentBreakdown {
  const numNights = Math.max(0, numDays - 1);
  const rooms = Math.ceil(partySize / 2);
  const vehicles = partySize <= 6 ? 1 : Math.ceil(partySize / 5);
  return {
    numNights,
    rooms,
    vehicles,
    fuelINR: destination.approximateRoundTripFuelINR * vehicles,
    tollsINR: destination.approximateRoundTripTollsINR * vehicles,
    stayINR: destination.approximateOneNightStayINR * numNights * rooms,
  };
}
