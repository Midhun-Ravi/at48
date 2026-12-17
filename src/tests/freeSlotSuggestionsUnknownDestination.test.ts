import { describe, expect, it } from 'vitest';
import type { TimetableEntry } from '../types';
import {
  buildFreeSlotSuggestions,
  hasFreeSlotSuggestions,
} from '../utils/freeTimeSuggestions';

const daytimeSlot: TimetableEntry = {
  id: 'free-d2-unknown',
  category: 'FREE',
  label: 'Daytime free time',
  startTime: '2026-12-27T10:00',
  endTime: '2026-12-27T15:30',
  day: 2,
  isCustom: false,
  isRestBuffer: false,
};

describe('free-slot suggestions for destinations without curated data', () => {
  it.each(['unsupported-dest', 'wayanad', 'constructor', ''])(
    'returns no plans for %j',
    destinationId => {
      expect(hasFreeSlotSuggestions(destinationId)).toBe(false);
      expect(
        buildFreeSlotSuggestions({
          destinationId,
          departureDateTime: '2026-12-26T08:00',
          day: 2,
          dayFreeSlots: [daytimeSlot],
        })
      ).toEqual({});
    }
  );
});
