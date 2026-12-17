import type {
  OotyAttractionFee,
  OotyAttractionHours,
  OotyMoodTag,
  OotyPinEvidence,
} from '../types';
import { computeRoundedPlaceDurationMinutes } from './ootyData';

export type MysuruAreaId =
  | 'palace-core'
  | 'zoo-karanji-side'
  | 'city-north-corridor'
  | 'chamundi-hill'
  | 'krs-out-of-town'
  | 'srirangapatna-out-of-town';

export interface MysuruAttraction {
  id: string;
  name: string;
  suggestible: boolean;
  confidence: 'High' | 'Medium' | 'Low';
  pin: Omit<OotyPinEvidence, 'source'> & { source: 'osm-nominatim' };
  hours: Omit<OotyAttractionHours, 'source'> & {
    source: 'official-site' | 'conflicting-unconfirmed' | 'unverified';
  };
  fee: Omit<OotyAttractionFee, 'kind' | 'source'> & {
    kind: OotyAttractionFee['kind'] | 'conflicting-unconfirmed';
    source: OotyAttractionFee['source'] | 'conflicting-sources' | 'unverified';
  };
  areaId: MysuruAreaId;
  onWayCorridor: boolean;
  outOfTown: boolean;
  mustArriveBefore?: string;
  moodTags: OotyMoodTag[];
}

export interface MysuruAddPlaceDurationSpec {
  attractionId: string;
  stayMinutes: number;
  travelMinutes: number;
  kind: 'one-way' | 'round-trip';
  costPerPersonINR: number;
  roleSummary: string;
  farNote?: string;
}

export interface MysuruCuratedPlaceItem {
  attraction: MysuruAttraction;
  spec: MysuruAddPlaceDurationSpec;
  durationMinutes: number;
  breakdownText: string;
}

export const MYSURU_ALL_MOODS: readonly OotyMoodTag[] = [
  'Calm',
  'Together',
  'Curious',
  'Romantic',
  'Excited',
];

export const MYSURU_MOOD_MIN_PLACES = 3;

/**
 * Weekday closures handled specifically in the suggestion selector (0 = Sun .. 2 = Tue .. 6 = Sat)
 * without altering the shared `OotyAttractionHours` union in `src/types.ts`.
 */
export const MYSURU_WEEKDAY_CLOSURES: Readonly<Record<string, readonly number[]>> = {
  'mysuru-zoo': [2],
  'mysuru-karanji-lake': [2],
  'mysuru-rail-museum': [2],
};

export const MYSURU_ATTRACTIONS: readonly MysuruAttraction[] = [
  {
    id: 'mysuru-zoo',
    name: 'Mysore Zoo (Sri Chamarajendra Zoological Gardens)',
    suggestible: true,
    confidence: 'High',
    pin: {
      lat: 12.3006384,
      lng: 76.6682663,
      source: 'osm-nominatim',
      seenOn: '2026-12-16',
      label: 'OSM way/28950421',
    },
    hours: {
      source: 'official-site',
      seenOn: '2026-12-16',
      days: 'all',
      allDays: { openTime: '08:30', closeTime: '17:30' },
      displayText: '8:30 am to 5:30 pm, closed Tuesdays (last entry 4:30 pm), seen Dec 2026',
    },
    fee: {
      kind: 'official-listed',
      amountINR: 120,
      source: 'official-site',
      seenOn: '2026-12-16',
      displayText: '₹120 adult, ₹60 child (official zoo site)',
    },
    areaId: 'zoo-karanji-side',
    onWayCorridor: false,
    outOfTown: false,
    mustArriveBefore: '16:30',
    moodTags: ['Together', 'Curious'],
  },
  {
    id: 'mysuru-karanji-lake',
    name: 'Karanji Lake Nature Park',
    suggestible: true,
    confidence: 'High',
    pin: {
      lat: 12.3021792,
      lng: 76.6732818,
      source: 'osm-nominatim',
      seenOn: '2026-12-16',
      label: 'OSM relation/2310424',
    },
    hours: {
      source: 'official-site',
      seenOn: '2026-12-16',
      days: 'all',
      allDays: { openTime: '08:30', closeTime: '17:30' },
      displayText: '8:30 am to 5:30 pm, closed Tuesdays, seen Dec 2026',
    },
    fee: {
      kind: 'official-listed',
      amountINR: 60,
      source: 'official-site',
      seenOn: '2026-12-16',
      displayText: '₹60 adult, ₹30 child (official zoo site); boating fee not confirmed',
    },
    areaId: 'zoo-karanji-side',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  {
    id: 'mysuru-jaganmohan-palace',
    name: 'Jaganmohan Palace Art Gallery',
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 12.30681,
      lng: 76.65094,
      source: 'osm-nominatim',
      seenOn: '2026-12-16',
      label: 'OSM node/4629194947',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-16',
      days: 'all',
      allDays: { openTime: '10:00', closeTime: '17:00' },
      displayText: 'Usually 10:00 am to 5:00 pm daily, seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'the older district tourism page lists 10:00 am to 5:30 pm; recent listings say 8:30 am to 5:00 pm',
    },
    fee: {
      kind: 'conflicting-unconfirmed',
      amountINR: 75,
      source: 'conflicting-sources',
      seenOn: '2026-12-16',
      displayText: '₹75 adult listed recently, older district page lists ₹20; check at gate',
    },
    areaId: 'palace-core',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  {
    id: 'mysuru-st-philomenas',
    name: "St. Philomena's Cathedral",
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 12.3209949,
      lng: 76.6582822,
      source: 'osm-nominatim',
      seenOn: '2026-12-16',
      label: 'OSM way/28275837',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-16',
      days: 'split',
      monSat: { openTime: '08:00', closeTime: '18:00' },
      sunday: { openTime: '11:30', closeTime: '17:30' },
      displayText: 'Usually Mon-Sat 8:00 am to 6:00 pm, Sun 11:30 am to 5:30 pm (between Masses), seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'the older district tourism page lists 8:00 am to 8:00 pm; guides cite 6:00 pm close; Sunday morning and 6:00 pm Masses run inside cathedral',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-16',
      displayText: 'Free entry',
    },
    areaId: 'city-north-corridor',
    onWayCorridor: true,
    outOfTown: false,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  {
    id: 'mysuru-rail-museum',
    name: 'Railway Museum, Mysuru',
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 12.3158751,
      lng: 76.643859,
      source: 'osm-nominatim',
      seenOn: '2026-12-16',
      label: 'OSM way/316013396',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-16',
      days: 'all',
      allDays: { openTime: '10:00', closeTime: '17:30' },
      displayText: 'Usually 10:00 am to 5:30 pm, closed Tuesdays (reported), seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'the older district tourism page lists 9:30 am to 5:30 pm without weekly off; recent listings say 10:00 am start and Tuesday closed',
    },
    fee: {
      kind: 'conflicting-unconfirmed',
      amountINR: 50,
      source: 'conflicting-sources',
      seenOn: '2026-12-16',
      displayText: '₹50 adult listed recently, older district page lists ₹20; check at gate',
    },
    areaId: 'city-north-corridor',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Together', 'Curious'],
  },
  {
    id: 'mysuru-chamundi-hill',
    name: 'Chamundi Hill (Chamundeshwari Temple & Viewpoint)',
    suggestible: true,
    confidence: 'Medium',
    pin: {
      lat: 12.2724724,
      lng: 76.6707019,
      source: 'osm-nominatim',
      seenOn: '2026-12-16',
      label: 'OSM relation/5422792',
    },
    hours: {
      source: 'conflicting-unconfirmed',
      seenOn: '2026-12-16',
      days: 'all',
      allDays: { openTime: '07:30', closeTime: '13:30' },
      displayText: 'Morning darshan 7:30 am to 1:30 pm daily, seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'afternoon and evening darshan hours vary across the temple authority and older district tourism page; hilltop viewpoints stay open past dusk',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-16',
      displayText: 'Free general darshan and viewpoint',
    },
    areaId: 'chamundi-hill',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Calm', 'Together', 'Curious', 'Romantic'],
  },
  // Stored only: daytime free slots cannot deliver the ~6:30 pm musical fountain
  {
    id: 'mysuru-brindavan-gardens',
    name: 'Brindavan Gardens (KRS)',
    suggestible: false,
    confidence: 'Medium',
    pin: {
      lat: 12.4208333,
      lng: 76.5740996,
      source: 'osm-nominatim',
      seenOn: '2026-12-16',
      label: 'OSM way/151380456',
    },
    hours: {
      source: 'official-site',
      seenOn: '2026-12-16',
      days: 'all',
      allDays: { openTime: '06:30', closeTime: '20:00' },
      displayText: 'Usually 6:30 am to 8:00 pm daily (fountain from 6:30 pm), seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'Karnataka Tourism lists 6:30 am to 8:00 pm; some listings extend weekend closing to 8:30–9:00 pm',
    },
    fee: {
      kind: 'conflicting-unconfirmed',
      amountINR: 100,
      source: 'conflicting-sources',
      seenOn: '2026-12-16',
      displayText: '₹100 adult reported recently, Karnataka Tourism lists ₹50; check at gate',
    },
    areaId: 'krs-out-of-town',
    onWayCorridor: false,
    outOfTown: true,
    moodTags: ['Calm', 'Together', 'Romantic'],
  },
  {
    id: 'mysuru-srirangapatna-temple',
    name: 'Sri Ranganathaswamy Temple (Srirangapatna)',
    suggestible: true,
    confidence: 'High',
    pin: {
      lat: 12.4250788,
      lng: 76.679295,
      source: 'osm-nominatim',
      seenOn: '2026-12-16',
      label: 'OSM way/95800935',
    },
    hours: {
      source: 'official-site',
      seenOn: '2026-12-16',
      days: 'all',
      allDays: { openTime: '07:30', closeTime: '13:00' },
      displayText: 'Morning darshan 7:30 am to 1:00 pm daily, seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'closed midday; afternoon and evening darshan 4:00 pm to 8:00 pm per Karnataka Tourism',
    },
    fee: {
      kind: 'free-or-gate',
      amountINR: 0,
      source: 'official-site',
      seenOn: '2026-12-16',
      displayText: 'Free general darshan',
    },
    areaId: 'srirangapatna-out-of-town',
    onWayCorridor: true,
    outOfTown: true,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  // Stored for reference only; never suggested until hours/fees are confirmed on official portals
  {
    id: 'mysuru-lalitha-mahal',
    name: 'Lalitha Mahal Palace (Exterior & Grounds)',
    suggestible: false,
    confidence: 'Low',
    pin: {
      lat: 12.2982599,
      lng: 76.692515,
      source: 'osm-nominatim',
      seenOn: '2026-12-16',
      label: 'OSM relation/5364802',
    },
    hours: {
      source: 'unverified',
      seenOn: '2026-12-16',
      days: 'all',
      allDays: { openTime: '10:00', closeTime: '18:00' },
      displayText: 'Hours not confirmed; check locally',
      checkLocally: true,
      hoursContext: 'Karnataka Tourism and the palace hotel page do not publish day-visitor hours',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'official-site',
      seenOn: '2026-12-16',
      displayText: 'Entry fee required for non-staying visitors; check at gate',
    },
    areaId: 'chamundi-hill',
    onWayCorridor: false,
    outOfTown: false,
    moodTags: ['Calm', 'Together', 'Curious', 'Romantic'],
  },
  {
    id: 'mysuru-daria-daulat',
    name: "Daria Daulat Bagh (Tipu's Summer Palace)",
    suggestible: false,
    confidence: 'Low',
    pin: {
      lat: 12.4194915,
      lng: 76.6966778,
      source: 'osm-nominatim',
      seenOn: '2026-12-16',
      label: 'OSM way/142758504',
    },
    hours: {
      source: 'unverified',
      seenOn: '2026-12-16',
      days: 'all',
      allDays: { openTime: '08:30', closeTime: '17:30' },
      displayText: 'Hours not confirmed; check locally',
      checkLocally: true,
      hoursContext: 'Karnataka Tourism covers historical overview without hours and no monument schedule opened on the central archive portal',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'unverified',
      seenOn: '2026-12-16',
      displayText: 'Fees vary, check at the gate',
    },
    areaId: 'srirangapatna-out-of-town',
    onWayCorridor: true,
    outOfTown: true,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
];

export const MYSURU_ADD_PLACE_DURATION_SPECS: readonly MysuruAddPlaceDurationSpec[] = [
  {
    attractionId: 'mysuru-zoo',
    stayMinutes: 180,
    travelMinutes: 3,
    kind: 'one-way',
    costPerPersonINR: 120,
    roleSummary: 'Shaded zoo campus beside Karanji Lake',
  },
  {
    attractionId: 'mysuru-karanji-lake',
    stayMinutes: 90,
    travelMinutes: 3,
    kind: 'one-way',
    costPerPersonINR: 60,
    roleSummary: 'Lakeside nature walk, aviary, orchidarium and butterfly park',
  },
  {
    attractionId: 'mysuru-jaganmohan-palace',
    stayMinutes: 75,
    travelMinutes: 3,
    kind: 'one-way',
    costPerPersonINR: 75,
    roleSummary: 'Historic palace turned art gallery',
  },
  {
    attractionId: 'mysuru-st-philomenas',
    stayMinutes: 45,
    travelMinutes: 3,
    kind: 'one-way',
    costPerPersonINR: 0,
    roleSummary: 'Neo-Gothic cathedral with twin spires',
  },
  {
    attractionId: 'mysuru-rail-museum',
    stayMinutes: 75,
    travelMinutes: 5,
    kind: 'one-way',
    costPerPersonINR: 50,
    roleSummary: 'Vintage steam locomotives and heritage carriages',
  },
  {
    attractionId: 'mysuru-chamundi-hill',
    stayMinutes: 90,
    travelMinutes: 16,
    kind: 'one-way',
    costPerPersonINR: 0,
    roleSummary: 'Hilltop temple, monolithic Nandi and Mysuru city overlook',
  },
  {
    attractionId: 'mysuru-brindavan-gardens',
    stayMinutes: 120,
    travelMinutes: 80,
    kind: 'round-trip',
    costPerPersonINR: 100,
    roleSummary: 'KRS terraced gardens; the musical fountain starts about 6:30 pm',
    farNote: 'Out of town · about 40 min drive from Palace (Karnataka Tourism estimate)',
  },
  {
    attractionId: 'mysuru-srirangapatna-temple',
    stayMinutes: 60,
    travelMinutes: 46,
    kind: 'round-trip',
    costPerPersonINR: 0,
    roleSummary: 'Historic Kaveri river-island Ranganathaswamy temple',
    farNote: 'Out of town · about 23 min drive from Palace (46 min round trip; closes midday)',
  },
];

export function formatMysuruAddPlaceBreakdown(
  spec: Pick<MysuruAddPlaceDurationSpec, 'stayMinutes' | 'travelMinutes' | 'kind'>
): string {
  return spec.kind === 'round-trip'
    ? `${spec.stayMinutes} min stay + about ${spec.travelMinutes} min round trip`
    : `${spec.stayMinutes} min stay + about ${spec.travelMinutes} min travel`;
}

export function getMysuruSuggestibleItems(): MysuruCuratedPlaceItem[] {
  const specsById = new Map(MYSURU_ADD_PLACE_DURATION_SPECS.map(s => [s.attractionId, s]));
  return MYSURU_ATTRACTIONS.filter(a => a.suggestible)
    .map(attraction => {
      const spec = specsById.get(attraction.id);
      if (!spec) return null;
      return {
        attraction,
        spec,
        durationMinutes: computeRoundedPlaceDurationMinutes(spec.stayMinutes, spec.travelMinutes),
        breakdownText: formatMysuruAddPlaceBreakdown(spec),
      };
    })
    .filter((item): item is MysuruCuratedPlaceItem => item !== null);
}

export function computeMysuruMoodAvailability(
  attractions: readonly MysuruAttraction[] = MYSURU_ATTRACTIONS.filter(a => a.suggestible),
  minPlaces: number = MYSURU_MOOD_MIN_PLACES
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
  const availableMoods = MYSURU_ALL_MOODS.filter(m => counts[m] >= minPlaces);
  const hiddenMoods = MYSURU_ALL_MOODS.filter(m => counts[m] < minPlaces);
  return { counts, availableMoods, hiddenMoods };
}

export function findMysuruAttractionById(id: string): MysuruAttraction | undefined {
  return MYSURU_ATTRACTIONS.find(a => a.id === id);
}

export function findMysuruAttractionByName(name: string): MysuruAttraction | undefined {
  const normalized = name.trim().toLowerCase();
  return MYSURU_ATTRACTIONS.find(a => a.name.toLowerCase() === normalized);
}
