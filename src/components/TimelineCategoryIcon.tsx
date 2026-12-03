import type { LucideIcon } from 'lucide-react';
import {
  Armchair,
  BedDouble,
  Car,
  Coffee,
  Hourglass,
  Moon,
  Route,
  Sun,
  Utensils,
} from 'lucide-react';
import type { TimelineCategory } from '../types';

export type TimelineIconName =
  | 'Route'
  | 'Coffee'
  | 'Utensils'
  | 'Hourglass'
  | 'Car'
  | 'BedDouble'
  | 'Armchair'
  | 'Moon'
  | 'Sun';

interface ResolvedTimelineIcon {
  name: TimelineIconName;
  Icon: LucideIcon;
  className: string;
}

const DEFAULT_ICON_CLASS = 'mt-0.5 h-4 w-4 shrink-0 text-ink';

/** Resolve each timeline entry category (and rest-buffer / time-of-day flag) to its icon, or null when unknown. */
export function resolveTimelineCategoryIcon(
  category: TimelineCategory | string,
  options?: { isRestBuffer?: boolean; isEvening?: boolean },
): ResolvedTimelineIcon | null {
  if (options?.isRestBuffer && (category === 'REST' || category === 'ACTIVITY')) {
    return {
      name: 'Armchair',
      Icon: Armchair,
      className: 'mt-0.5 h-4 w-4 shrink-0 text-indigo-700',
    };
  }
  if (category === 'REST') {
    return { name: 'BedDouble', Icon: BedDouble, className: DEFAULT_ICON_CLASS };
  }

  switch (category) {
    case 'DRIVE':
      return {
        name: 'Route',
        Icon: Route,
        className: 'mt-0.5 h-4 w-4 shrink-0 text-brand-strong',
      };
    case 'PITSTOP':
      return { name: 'Coffee', Icon: Coffee, className: DEFAULT_ICON_CLASS };
    case 'MEAL':
      return { name: 'Utensils', Icon: Utensils, className: DEFAULT_ICON_CLASS };
    case 'WAIT':
      return { name: 'Hourglass', Icon: Hourglass, className: DEFAULT_ICON_CLASS };
    case 'TRANSFER':
      return { name: 'Car', Icon: Car, className: DEFAULT_ICON_CLASS };
    case 'CHECK_IN':
      return { name: 'BedDouble', Icon: BedDouble, className: DEFAULT_ICON_CLASS };
    case 'FREE':
      return options?.isEvening
        ? { name: 'Moon', Icon: Moon, className: DEFAULT_ICON_CLASS }
        : { name: 'Sun', Icon: Sun, className: 'mt-0.5 h-4 w-4 shrink-0 text-brand-strong' };
    default:
      return null;
  }
}

export default function TimelineCategoryIcon({
  category,
  isRestBuffer,
  isEvening,
}: {
  category: TimelineCategory | string;
  isRestBuffer?: boolean;
  isEvening?: boolean;
}) {
  const resolved = resolveTimelineCategoryIcon(category, { isRestBuffer, isEvening });
  if (!resolved) return null;
  const { Icon, className } = resolved;
  return <Icon className={className} strokeWidth={1.75} aria-hidden="true" />;
}
