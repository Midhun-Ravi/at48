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

export type NandiAreaId = 'summit-plateau' | 'muddenahalli-foothills';

export interface NandiAttraction {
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
  areaId: NandiAreaId;
  onWayCorridor: boolean;
  outOfTown: boolean;
  moodTags: OotyMoodTag[];
}

export interface NandiAddPlaceDurationSpec {
  attractionId: string;
  stayMinutes: number;
  travelMinutes: number;
  kind: 'one-way' | 'round-trip';
  costPerPersonINR: number;
  roleSummary: string;
  farNote?: string;
}

export interface NandiCuratedPlaceItem {
  attraction: NandiAttraction;
  spec: NandiAddPlaceDurationSpec;
  durationMinutes: number;
  breakdownText: string;
}

export const NANDI_ALL_MOODS: readonly OotyMoodTag[] = [
  'Calm',
  'Together',
  'Curious',
  'Romantic',
  'Excited',
];

export const NANDI_MOOD_MIN_PLACES = 3;

// Backlog (not suggestible here): Skandagiri / Kalawara Betta requires a 3:30-4:15 am start
// and mandatory advance online Forest Dept permit (no walk-ins).
export const NANDI_ATTRACTIONS: readonly NandiAttraction[] = [
  {
    id: 'nandi-tipu-drop',
    name: "Tipu's Drop",
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 13.3681232,
      lng: 77.681081,
      source: 'osm-map-api',
      seenOn: '2026-12-17',
      label: 'OSM node/2424154985',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '06:00', closeTime: '18:00' },
      displayText: 'Usually 6:00 am to 6:00 pm daily (hill gate hours), seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'follows main Nandi Hills gate hours (6:00 am to 6:00 pm); no separate cliff-gate timings posted',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-17',
      displayText: 'Included with Nandi Hills entry',
    },
    areaId: 'summit-plateau',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Together', 'Curious'],
  },
  {
    id: 'nandi-fort-ruins',
    name: "Tipu's Summer Residence & Nandi Durga Fort",
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 13.3718913,
      lng: 77.6805343,
      source: 'osm-map-api',
      seenOn: '2026-12-17',
      label: 'OSM node/3995018999',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '06:00', closeTime: '18:00' },
      displayText: 'Usually 6:00 am to 6:00 pm daily (fort grounds), seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'lodge interior access is unconfirmed',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-17',
      displayText: 'Included with Nandi Hills entry',
    },
    areaId: 'summit-plateau',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Together', 'Curious'],
  },
  {
    id: 'nandi-amruth-sarovar',
    name: 'Amruth Sarovar',
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 13.3712976,
      lng: 77.680963,
      source: 'osm-nominatim',
      seenOn: '2026-12-17',
      label: 'OSM way/234116810',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '06:00', closeTime: '18:00' },
      displayText: 'Usually 6:00 am to 6:00 pm daily (hill gate hours), seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'day visitors must exit by the 6:00 pm hill gate closure',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-17',
      displayText: 'Included with Nandi Hills entry',
    },
    areaId: 'summit-plateau',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  // Stored only until temple sanctum opening/closing hours inside plateau are confirmed
  {
    id: 'nandi-yoga-nandeeshwara',
    name: 'Yoga Nandeeshwara Temple',
    suggestible: false,
    confidence: 'Low',
    pin: {
      lat: 13.368477,
      lng: 77.6838938,
      source: 'osm-nominatim',
      seenOn: '2026-12-17',
      label: 'OSM way/306788563',
    },
    hours: {
      source: 'unverified',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '06:00', closeTime: '18:00' },
      displayText: 'Hours not confirmed; check locally',
      checkLocally: true,
      hoursContext: 'plateau gate opens 6:00 am to 6:00 pm; sanctum darshan timings not confirmed',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-17',
      displayText: 'Included with Nandi Hills entry',
    },
    areaId: 'summit-plateau',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  // Stored only: functioning Horticulture guest house; interiors restricted to overnight guests
  {
    id: 'nandi-nehru-nilaya',
    name: 'Nehru Nilaya (Cubbon Summer Bungalow & Gardens)',
    suggestible: false,
    confidence: 'Low',
    pin: {
      lat: 13.3704832,
      lng: 77.6852487,
      source: 'osm-nominatim',
      seenOn: '2026-12-17',
      label: 'OSM way/617781804',
    },
    hours: {
      source: 'unverified',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '09:00', closeTime: '18:00' },
      displayText: 'Hours not confirmed; check locally',
      checkLocally: true,
      hoursContext: 'guest-house interiors restricted to booked overnight guests; day-visitor rules unconfirmed',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'unverified',
      seenOn: '2026-12-17',
      displayText: 'Check locally',
    },
    areaId: 'summit-plateau',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Together', 'Curious'],
  },
  // Stored only: official district page omits hours; secondary listing has inconsistent weekday text
  {
    id: 'nandi-muddenahalli',
    name: 'Sir M. Visvesvaraya Memorial & Museum (Muddenahalli)',
    suggestible: false,
    confidence: 'Low',
    pin: {
      lat: 13.40779,
      lng: 77.695327,
      source: 'osm-map-api',
      seenOn: '2026-12-17',
      label: 'OSM way/249199147',
    },
    hours: {
      source: 'unverified',
      seenOn: '2026-12-17',
      days: 'all',
      allDays: { openTime: '11:00', closeTime: '17:00' },
      displayText: 'Hours not confirmed; check locally',
      checkLocally: true,
      hoursContext: 'district page omits hours; secondary listings report Tuesday closure and unconfirmed weekday timings',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'unverified',
      seenOn: '2026-12-17',
      displayText: 'Free entry reported; check locally',
    },
    areaId: 'muddenahalli-foothills',
    onWayCorridor: false,
    outOfTown: true,
    moodTags: ['Together', 'Curious'],
  },
];

export const NANDI_ADD_PLACE_DURATION_SPECS: readonly NandiAddPlaceDurationSpec[] = [
  {
    attractionId: 'nandi-tipu-drop',
    stayMinutes: 30,
    travelMinutes: 5,
    kind: 'one-way',
    costPerPersonINR: 0,
    roleSummary: 'Cliff-edge viewpoint over the valleys below',
  },
  {
    attractionId: 'nandi-fort-ruins',
    stayMinutes: 45,
    travelMinutes: 5,
    kind: 'one-way',
    costPerPersonINR: 0,
    roleSummary: "Hilltop fort walls, arches and the remains of Tipu's summer lodge",
  },
  {
    attractionId: 'nandi-amruth-sarovar',
    stayMinutes: 30,
    travelMinutes: 5,
    kind: 'one-way',
    costPerPersonINR: 0,
    roleSummary: 'Old spring-fed reservoir on Nandi Hills',
  },
];

export function formatNandiAddPlaceBreakdown(
  spec: Pick<NandiAddPlaceDurationSpec, 'stayMinutes' | 'travelMinutes' | 'kind'>
): string {
  return formatOotyAddPlaceBreakdown(spec);
}

export function getNandiSuggestibleItems(): NandiCuratedPlaceItem[] {
  const specsById = new Map(NANDI_ADD_PLACE_DURATION_SPECS.map(s => [s.attractionId, s]));
  return NANDI_ATTRACTIONS.filter(a => a.suggestible)
    .map(attraction => {
      const spec = specsById.get(attraction.id);
      if (!spec) return null;
      return {
        attraction,
        spec,
        durationMinutes: computeRoundedPlaceDurationMinutes(spec.stayMinutes, spec.travelMinutes),
        breakdownText: formatNandiAddPlaceBreakdown(spec),
      };
    })
    .filter((item): item is NandiCuratedPlaceItem => item !== null);
}

export function computeNandiMoodAvailability(
  attractions: readonly NandiAttraction[] = NANDI_ATTRACTIONS.filter(a => a.suggestible),
  minPlaces: number = NANDI_MOOD_MIN_PLACES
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
  const availableMoods = NANDI_ALL_MOODS.filter(m => counts[m] >= minPlaces);
  const hiddenMoods = NANDI_ALL_MOODS.filter(m => counts[m] < minPlaces);
  return { counts, availableMoods, hiddenMoods };
}

export function findNandiAttractionById(id: string): NandiAttraction | undefined {
  return NANDI_ATTRACTIONS.find(a => a.id === id);
}

export function findNandiAttractionByName(name: string): NandiAttraction | undefined {
  const normalized = name.trim().toLowerCase();
  return NANDI_ATTRACTIONS.find(a => a.name.toLowerCase() === normalized);
}
