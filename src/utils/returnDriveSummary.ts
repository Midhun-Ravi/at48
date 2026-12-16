import { parseIST } from '../engine/scheduler';
import type { TimetableEntry } from '../types';
import { formatDuration, formatTimeRange12h } from './formatters';

export interface ReturnDriveSummary {
  day: number;
  startTime: string;
  endTime: string;
  drivingMinutes: number;
  stopMinutes: number;
  rangeText: string;
  durationText: string;
  fullText: string;
}

/**
 * Summarises all return DRIVE legs on the final trip day from first leg start to last leg end,
 * reporting pure driving sum and any mid-return pitstop pause duration between legs.
 */
export function summarizeReturnDrive(timeline: readonly TimetableEntry[]): ReturnDriveSummary | null {
  const allDrives = timeline.filter(entry => entry.category === 'DRIVE');
  if (allDrives.length === 0) return null;

  const finalDay = allDrives[allDrives.length - 1].day;
  const sameDayDrives = allDrives.filter(entry => entry.day === finalDay);
  const explicitReturnDrives = sameDayDrives.filter(entry => /^Return\b/i.test(entry.label));
  const returnLegs =
    explicitReturnDrives.length > 0
      ? explicitReturnDrives
      : [sameDayDrives[sameDayDrives.length - 1]];

  const firstLeg = returnLegs[0];
  const lastLeg = returnLegs[returnLegs.length - 1];
  const drivingMinutes = returnLegs.reduce(
    (sum, leg) => sum + Math.round((parseIST(leg.endTime) - parseIST(leg.startTime)) / 60_000),
    0
  );
  const spanMinutes = Math.round(
    (parseIST(lastLeg.endTime) - parseIST(firstLeg.startTime)) / 60_000
  );
  const stopMinutes = Math.max(0, spanMinutes - drivingMinutes);

  const rangeText = formatTimeRange12h(firstLeg.startTime, lastLeg.endTime);
  const drivingLabel = formatDuration(drivingMinutes);
  const durationText =
    stopMinutes > 0
      ? `${drivingLabel} driving, plus ${formatDuration(stopMinutes)} stop`
      : drivingLabel;

  return {
    day: finalDay,
    startTime: firstLeg.startTime,
    endTime: lastLeg.endTime,
    drivingMinutes,
    stopMinutes,
    rangeText,
    durationText,
    fullText: `Day ${finalDay} return drive: ${rangeText} (${durationText})`,
  };
}
