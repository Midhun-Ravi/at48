import type {
  OotyAttractionFee,
  OotyAttractionHours,
  OotyMoodTag,
  OotyPinEvidence,
} from '../types';
import {
  computeRoundedPlaceDurationMinutes,
  formatOotyAddPlaceBreakdown,
} from './ootyData';

export type CoorgAreaId =
  | 'madikeri-town'
  | 'kushalnagar-corridor'
  | 'talakaveri-west'
  | 'pushpagiri-north';

export interface CoorgAttraction {
  id: string;
  name: string;
  suggestible: boolean;
  confidence: 'High' | 'Medium' | 'Low';
  pin: Omit<OotyPinEvidence, 'source'> & {
    source: 'osm-nominatim' | 'osm-map-api';
  };
  hours: Omit<OotyAttractionHours, 'source'> & {
    source: 'official-site' | 'conflicting-unconfirmed' | 'unverified';
  };
  fee: Omit<OotyAttractionFee, 'kind' | 'source'> & {
    kind: OotyAttractionFee['kind'] | 'conflicting-unconfirmed';
    source: OotyAttractionFee['source'] | 'conflicting-sources' | 'unverified';
  };
  areaId: CoorgAreaId;
  onWayCorridor: boolean;
  outOfTown: boolean;
  moodTags: OotyMoodTag[];
}

export interface CoorgAddPlaceDurationSpec {
  attractionId: string;
  stayMinutes: number;
  travelMinutes: number;
  kind: 'one-way' | 'round-trip';
  costPerPersonINR: number;
  roleSummary: string;
  farNote?: string;
}

export interface CoorgCuratedPlaceItem {
  attraction: CoorgAttraction;
  spec: CoorgAddPlaceDurationSpec;
  durationMinutes: number;
  breakdownText: string;
}

export const COORG_ALL_MOODS: readonly OotyMoodTag[] = [
  'Calm',
  'Together',
  'Curious',
  'Romantic',
  'Excited',
];

export const COORG_MOOD_MIN_PLACES = 3;

/**
 * Weekday closures handled in the suggestion selector (0 = Sun, 1 = Mon .. 6 = Sat)
 * without altering the shared `OotyAttractionHours` union in `src/types.ts`.
 */
export const COORG_WEEKDAY_CLOSURES: Readonly<Record<string, readonly number[]>> = {
  'coorg-madikeri-fort': [1],
};

export const COORG_ATTRACTIONS: readonly CoorgAttraction[] = [
  {
    id: 'coorg-omkareshwara',
    name: 'Omkareshwara Temple',
    suggestible: true,
    confidence: 'High',
    pin: {
      lat: 12.42054,
      lng: 75.74126,
      source: 'osm-nominatim',
      seenOn: '2026-12-17',
      label: 'OSM way/406477730',
    },
    hours: {
      source: 'official-site',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '06:30', closeTime: '12:00' },
      displayText: 'Morning darshan 6:30 am to 12:00 pm daily, seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'afternoon reopening 5:00 pm to 8:00 pm',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-17',
      displayText: 'Free entry',
    },
    areaId: 'madikeri-town',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  {
    id: 'coorg-namdroling',
    name: 'Namdroling Monastery (Golden Temple)',
    suggestible: true,
    confidence: 'High',
    pin: {
      lat: 12.43125,
      lng: 75.967,
      source: 'osm-nominatim',
      seenOn: '2026-12-17',
      label: 'OSM way/209368248',
    },
    hours: {
      source: 'official-site',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '07:00', closeTime: '19:00' },
      displayText: '7:00 am to 7:00 pm daily, seen Dec 2026',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-17',
      displayText: 'Free entry',
    },
    areaId: 'kushalnagar-corridor',
    onWayCorridor: true,
    outOfTown: true,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  {
    id: 'coorg-nisargadhama',
    name: 'Kaveri Nisargadhama',
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 12.4416321,
      lng: 75.9335252,
      source: 'osm-nominatim',
      seenOn: '2026-12-17',
      label: 'OSM way/431410162',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '09:00', closeTime: '17:00' },
      displayText: 'Usually 9:00 am to 5:00 pm daily, seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'listings report 9:00 am to 5:00 pm daily; forest portal does not confirm closing time',
    },
    fee: {
      kind: 'conflicting-unconfirmed',
      amountINR: 80,
      source: 'conflicting-sources',
      seenOn: '2026-12-17',
      displayText: '₹80 adult reported recently; forest portal lists ₹20 (parking extra); check at gate',
    },
    areaId: 'kushalnagar-corridor',
    onWayCorridor: true,
    outOfTown: true,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  {
    id: 'coorg-madikeri-fort',
    name: 'Madikeri Fort & Government Museum',
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 12.42105,
      lng: 75.73858,
      source: 'osm-nominatim',
      seenOn: '2026-12-17',
      label: 'OSM relation/6432140',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '10:00', closeTime: '17:00' },
      displayText: 'Usually 10:00 am to 5:00 pm, closed Mondays, seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'closed Mondays; museum listings vary between 5:00 pm and 5:30 pm close',
    },
    fee: {
      kind: 'conflicting-unconfirmed',
      amountINR: 20,
      source: 'conflicting-sources',
      seenOn: '2026-12-17',
      displayText: 'Fort grounds free; museum ₹10 to ₹20 adult, check at gate',
    },
    areaId: 'madikeri-town',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Together', 'Curious'],
  },
  {
    id: 'coorg-talakaveri',
    name: 'Talakaveri',
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 12.385276,
      lng: 75.4908639,
      source: 'osm-map-api',
      seenOn: '2026-12-17',
      label: 'OSM node/601681738',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '06:00', closeTime: '18:00' },
      displayText: 'Usually 6:00 am to 6:00 pm daily, seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'some listings say 8:30 pm, but darshan rules forbid entry from 6:00 pm to 6:00 am',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-17',
      displayText: 'Free entry',
    },
    areaId: 'talakaveri-west',
    onWayCorridor: false,
    outOfTown: true,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  {
    id: 'coorg-bhagamandala',
    name: 'Bhagamandala (Sri Bhagandeshwara Temple & Triveni Sangam)',
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 12.38573,
      lng: 75.52902,
      source: 'osm-nominatim',
      seenOn: '2026-12-17',
      label: 'OSM node/1861233134',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '06:00', closeTime: '13:30' },
      displayText: 'Morning darshan 6:00 am to 1:30 pm daily, seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'closed midday; afternoon and evening darshan 3:00 pm to 8:00 pm reported locally',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-17',
      displayText: 'Free entry',
    },
    areaId: 'talakaveri-west',
    onWayCorridor: false,
    outOfTown: true,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  // Stored only: narrow visiting windows (< round-trip + stay), strict 2026 no-contact SOP, conflicting fees
  {
    id: 'coorg-dubare',
    name: 'Dubare Elephant Camp',
    suggestible: false,
    confidence: 'High',
    pin: {
      lat: 12.3710485,
      lng: 75.9051815,
      source: 'osm-nominatim',
      seenOn: '2026-12-17',
      label: 'OSM node/390877530',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '09:00', closeTime: '11:00' },
      displayText: 'Hours not confirmed for open walk-in slots; check locally',
      checkLocally: true,
      hoursContext: 'split capped slots 9:00 am to 11:00 am and 4:00 pm to 5:30 pm with no touching, feeding or bathing',
    },
    fee: {
      kind: 'conflicting-unconfirmed',
      amountINR: 251,
      source: 'conflicting-sources',
      seenOn: '2026-12-17',
      displayText: 'Fees vary across official entry/boat and tour operators; check at gate',
    },
    areaId: 'kushalnagar-corridor',
    onWayCorridor: true,
    outOfTown: true,
    moodTags: ['Together', 'Curious'],
  },
  // Stored only: mandatory per-vehicle 4x4 jeep (~₹2,500) cannot be represented per person
  {
    id: 'coorg-mandalpatti',
    name: 'Mandalpatti Viewpoint',
    suggestible: false,
    confidence: 'Medium',
    pin: {
      lat: 12.54605,
      lng: 75.70192,
      source: 'osm-nominatim',
      seenOn: '2026-12-17',
      label: 'OSM node/2633689081',
    },
    hours: {
      source: 'unverified',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '06:00', closeTime: '18:00' },
      displayText: 'Hours not confirmed; check locally',
      checkLocally: true,
      hoursContext: 'listings report 6:00 am to 6:00 pm; requires 4x4 jeep ascent',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'conflicting-sources',
      seenOn: '2026-12-17',
      displayText: 'Per-vehicle 4x4 jeep hire required plus entry ticket; check locally',
    },
    areaId: 'pushpagiri-north',
    onWayCorridor: false,
    outOfTown: true,
    moodTags: ['Calm', 'Curious'],
  },
];

export const COORG_ADD_PLACE_DURATION_SPECS: readonly CoorgAddPlaceDurationSpec[] = [
  {
    attractionId: 'coorg-omkareshwara',
    stayMinutes: 45,
    travelMinutes: 3,
    kind: 'one-way',
    costPerPersonINR: 0,
    roleSummary: 'Shiva temple and tank in central Madikeri',
  },
  {
    attractionId: 'coorg-namdroling',
    stayMinutes: 60,
    travelMinutes: 120,
    kind: 'round-trip',
    costPerPersonINR: 0,
    roleSummary: 'Tibetan Buddhist monastery known for its gilded Buddha statues, in Bylakuppe',
    farNote: 'Out of town · about 60 min drive from Madikeri (120 min round trip)',
  },
  {
    attractionId: 'coorg-nisargadhama',
    stayMinutes: 90,
    travelMinutes: 88,
    kind: 'round-trip',
    costPerPersonINR: 80,
    roleSummary: 'Kaveri river island park reached by a hanging bridge, with bamboo groves and a deer park',
    farNote: 'Out of town · about 44 min drive from Madikeri (88 min round trip)',
  },
  {
    attractionId: 'coorg-madikeri-fort',
    stayMinutes: 60,
    travelMinutes: 5,
    kind: 'one-way',
    costPerPersonINR: 20,
    roleSummary: 'Historic hill fort with a clock tower and a Government Museum',
  },
  {
    attractionId: 'coorg-talakaveri',
    stayMinutes: 60,
    travelMinutes: 180,
    kind: 'round-trip',
    costPerPersonINR: 0,
    roleSummary: 'Sacred source of the Kaveri river, with a shrine',
    farNote: 'Out of town · about 90 min drive from Madikeri (180 min round trip on a winding ghat road)',
  },
  {
    attractionId: 'coorg-bhagamandala',
    stayMinutes: 45,
    travelMinutes: 122,
    kind: 'round-trip',
    costPerPersonINR: 0,
    roleSummary: 'Temple at the Triveni Sangam, where three rivers meet',
    farNote: 'Out of town · about 61 min drive from Madikeri (122 min round trip)',
  },
];

export function formatCoorgAddPlaceBreakdown(
  spec: Pick<CoorgAddPlaceDurationSpec, 'stayMinutes' | 'travelMinutes' | 'kind'>
): string {
  return formatOotyAddPlaceBreakdown(spec);
}

export function getCoorgSuggestibleItems(): CoorgCuratedPlaceItem[] {
  const specsById = new Map(COORG_ADD_PLACE_DURATION_SPECS.map(s => [s.attractionId, s]));
  return COORG_ATTRACTIONS.filter(a => a.suggestible)
    .map(attraction => {
      const spec = specsById.get(attraction.id);
      if (!spec) return null;
      return {
        attraction,
        spec,
        durationMinutes: computeRoundedPlaceDurationMinutes(spec.stayMinutes, spec.travelMinutes),
        breakdownText: formatCoorgAddPlaceBreakdown(spec),
      };
    })
    .filter((item): item is CoorgCuratedPlaceItem => item !== null);
}

export function computeCoorgMoodAvailability(
  attractions: readonly CoorgAttraction[] = COORG_ATTRACTIONS.filter(a => a.suggestible),
  minPlaces: number = COORG_MOOD_MIN_PLACES
): {
  counts: Record<OotyMoodTag, number>;
  availableMoods: OotyMoodTag[];
  hiddenMoods: OotyMoodTag[];
} {
  const counts: Record<OotyMoodTag, number> = {
    Calm: 0,
    Together: 0,
    Curious: 0,
    Romantic: 0,
    Excited: 0,
  };
  for (const attr of attractions) {
    for (const tag of attr.moodTags) {
      counts[tag]++;
    }
  }
  const availableMoods = COORG_ALL_MOODS.filter(m => counts[m] >= minPlaces);
  const hiddenMoods = COORG_ALL_MOODS.filter(m => counts[m] < minPlaces);
  return { counts, availableMoods, hiddenMoods };
}

export function findCoorgAttractionById(id: string): CoorgAttraction | undefined {
  return COORG_ATTRACTIONS.find(a => a.id === id);
}

export function findCoorgAttractionByName(name: string): CoorgAttraction | undefined {
  const normalized = name.trim().toLowerCase();
  return COORG_ATTRACTIONS.find(a => a.name.toLowerCase() === normalized);
}
