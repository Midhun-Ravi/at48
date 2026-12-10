import type {
  OotyAreaGroup,
  OotyAttraction,
  OotyCuratedPlace,
  OotyMeasuredLeg,
  OotyMoodTag,
} from '../types';

export const OOTY_ALL_MOODS: readonly OotyMoodTag[] = [
  'Calm',
  'Together',
  'Curious',
  'Romantic',
  'Excited',
];

export const OOTY_MOOD_MIN_PLACES = 3;

export const OOTY_ROUTE_BRIEF = {
  destinationId: 'ooty' as const,
  plannedOneWayDistanceKm: 305,
  plannedBaselineOneWayDriveMinutes: 390,
  honestDriveRangeText: 'about 7h 45m, up to 9h on busy days',
  preTripGuidanceNote:
    'Route is via Gudalur. The Kalhatty road is reported closed to non-local vehicles, so check current rules before you go.',
  routeCorridor: [
    'Bengaluru',
    'Mysuru',
    'Gundlupet',
    'Bandipur',
    'Mudumalai',
    'Gudalur',
    'Needle Rock',
    'Naduvattam',
    'Pykara',
    'Pine Forest',
    'Ooty',
  ] as const,
  knownGaps: {
    costs: 'fuel and toll estimates are for 275 km',
    gundlupetFuelClosed: true,
  },
} as const;

export const OOTY_ATTRACTIONS: OotyAttraction[] = [
  {
    id: 'ooty-botanical',
    name: 'Government Botanical Garden',
    pin: {
      lat: 11.41889,
      lng: 76.71139,
      source: 'google-maps',
      seenOn: '2026-12-10',
      label: 'Google plus code CP96+HH2',
    },
    hours: {
      source: 'google-maps',
      seenOn: '2026-12-10',
      days: 'all',
      allDays: { openTime: '08:00', closeTime: '18:30' },
      displayText: 'Usually 8:00 am to 6:30 pm, seen Dec 2026, check locally',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'google-maps',
      seenOn: '2026-12-10',
      displayText: 'Fees vary, check at the gate',
    },
    areaId: 'garden-side',
    onWayCorridor: false,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  {
    id: 'ooty-rose-garden',
    name: 'Government Rose Garden',
    pin: {
      lat: 11.4063171,
      lng: 76.7089794,
      source: 'google-maps',
      seenOn: '2026-12-10',
    },
    hours: {
      source: 'google-maps',
      seenOn: '2026-12-10',
      days: 'all',
      allDays: { openTime: '07:00', closeTime: '18:30' },
      displayText: 'Usually 7:00 am to 6:30 pm, seen Dec 2026, check locally',
    },
    fee: {
      kind: 'official-listed',
      amountINR: 100,
      source: 'official-site',
      seenOn: '2026-12-10',
      displayText: '₹100 (official-site listing; additional fees might apply)',
      note: 'additional fees might apply',
    },
    areaId: 'garden-side',
    onWayCorridor: false,
    moodTags: ['Calm', 'Together', 'Romantic'],
  },
  {
    id: 'ooty-boat-house',
    name: 'Ooty Lake and Boat House',
    pin: {
      lat: 11.4058361,
      lng: 76.6878842,
      source: 'google-maps',
      seenOn: '2026-12-10',
      label: 'Tamilnadu Tourism Boat House',
    },
    hours: {
      source: 'google-maps',
      seenOn: '2026-12-10',
      days: 'all',
      allDays: { openTime: '09:00', closeTime: '18:00' },
      displayText: 'Usually 9:00 am to 6:00 pm, seen Dec 2026, check locally',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'google-maps',
      seenOn: '2026-12-10',
      displayText: 'Fees vary, check at the gate',
    },
    areaId: 'lake-side',
    onWayCorridor: false,
    moodTags: ['Together'],
  },
  {
    id: 'ooty-tea-factory',
    name: 'Tea Factory and Museum',
    pin: {
      lat: 11.4118724,
      lng: 76.7208363,
      source: 'google-maps',
      seenOn: '2026-12-10',
    },
    hours: {
      source: 'google-maps',
      seenOn: '2026-12-10',
      days: 'all',
      allDays: { openTime: '09:00', closeTime: '18:00' },
      displayText: 'Usually 9:00 am to 6:00 pm, seen Dec 2026, check locally',
    },
    fee: {
      kind: 'official-listed',
      amountINR: 20,
      source: 'official-site',
      seenOn: '2026-12-10',
      displayText: '₹20 (official-site listing)',
    },
    areaId: 'garden-side',
    onWayCorridor: false,
    moodTags: ['Together', 'Curious'],
  },
  {
    id: 'ooty-doddabetta',
    name: 'Doddabetta Peak Viewpoint',
    pin: {
      lat: 11.4007,
      lng: 76.7357,
      source: 'google-maps',
      seenOn: '2026-12-10',
    },
    hours: {
      source: 'google-maps',
      seenOn: '2026-12-10',
      days: 'all',
      allDays: { openTime: '08:00', closeTime: '17:00' },
      displayText: 'Usually 8:00 am to 5:00 pm, seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'Summit listing (about 30 m from our pin); blogs say 07:00-18:00',
      note: 'mark check locally (blogs say 07:00-18:00)',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'google-maps',
      seenOn: '2026-12-10',
      displayText: 'Fees vary, check at the gate',
    },
    areaId: 'garden-side',
    onWayCorridor: false,
    roleLabel: 'hilltop add-on',
    moodTags: ['Together', 'Curious'],
  },
  {
    id: 'ooty-pine-forest',
    name: 'Pine Forest',
    pin: {
      lat: 11.4400934,
      lng: 76.6596806,
      source: 'google-maps',
      seenOn: '2026-12-10',
    },
    hours: {
      source: 'google-maps',
      seenOn: '2026-12-10',
      days: 'all',
      allDays: { openTime: '08:00', closeTime: '18:00' },
      displayText: 'Usually 8:00 am to 6:00 pm, seen Dec 2026, check locally',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'google-maps',
      seenOn: '2026-12-10',
      displayText: 'Fees vary, check at the gate',
    },
    areaId: 'corridor',
    alsoNearAreaId: 'lake-side',
    onWayCorridor: true,
    moodTags: ['Calm', 'Together', 'Romantic'],
  },
  {
    id: 'ooty-pykara',
    name: 'Pykara Lake and Falls',
    pin: {
      lat: 11.4548254,
      lng: 76.5974502,
      source: 'google-maps',
      seenOn: '2026-12-10',
      label: 'Pykara Lake Boat House',
    },
    hours: {
      source: 'google-maps',
      seenOn: '2026-12-10',
      days: 'all',
      allDays: { openTime: '10:00', closeTime: '17:30' },
      displayText: 'Usually 10:00 am to 5:30 pm, seen Dec 2026, check locally',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'google-maps',
      seenOn: '2026-12-10',
      displayText: 'Fees vary, check at the gate',
    },
    areaId: 'corridor',
    onWayCorridor: true,
    moodTags: ['Calm', 'Together', 'Romantic'],
    carryFoodAndFuelNote: 'Carry food and fuel',
  },
  {
    id: 'ooty-needle-rock',
    name: 'Needle Rock View Point',
    pin: {
      lat: 11.4992295,
      lng: 76.5208453,
      source: 'google-maps',
      seenOn: '2026-12-10',
    },
    hours: {
      source: 'google-maps',
      seenOn: '2026-12-10',
      days: 'all',
      allDays: { openTime: '07:00', closeTime: '17:00' },
      displayText: 'Usually 7:00 am to 5:00 pm, seen Dec 2026, check locally',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'google-maps',
      seenOn: '2026-12-10',
      displayText: 'Fees vary, check at the gate',
    },
    areaId: 'corridor',
    onWayCorridor: true,
    mustArriveBefore: '17:00',
    moodTags: ['Romantic', 'Excited'],
    carryFoodAndFuelNote: 'Carry food and fuel',
  },
  {
    id: 'ooty-st-stephens-church',
    name: "St. Stephen's Church",
    pin: {
      lat: 11.414673,
      lng: 76.7022813,
      source: 'google-maps',
      seenOn: '2026-12-10',
    },
    hours: {
      source: 'google-maps',
      seenOn: '2026-12-10',
      days: 'split',
      monSat: { openTime: '09:30', closeTime: '17:30' },
      sunday: { openTime: '09:00', closeTime: '14:30' },
      displayText: 'Usually Mon-Sat 9:30 am to 5:30 pm, Sun 9:00 am to 2:30 pm, seen Dec 2026, check locally',
    },
    fee: {
      kind: 'free-or-gate',
      source: 'google-maps',
      seenOn: '2026-12-10',
      displayText: 'Fees vary, check at the gate',
      note: 'Free or check at the gate',
    },
    areaId: 'garden-side',
    onWayCorridor: false,
    moodTags: ['Calm', 'Together', 'Curious'],
  },
  {
    id: 'ooty-avalanche',
    name: 'Avalanche Lake',
    pin: {
      lat: 11.3167556,
      lng: 76.5986667,
      source: 'google-maps',
      seenOn: '2026-12-10',
      label: 'Avalanche Lake',
    },
    hours: {
      source: 'google-maps',
      seenOn: '2026-12-10',
      days: 'all',
      allDays: { openTime: '09:30', closeTime: '17:00' },
      displayText: 'Usually 9:30 am to 5:00 pm (office hours), seen Dec 2026, check locally',
      checkLocally: true,
      hoursContext: 'Eco Tourism office hours; the office is about 2 km from the lake pin',
      note: 'Office hours belong to the Eco Tourism office (~2 km from the lake pin); last forest vehicle may leave earlier.',
    },
    fee: {
      kind: 'check-at-gate',
      source: 'google-maps',
      seenOn: '2026-12-10',
      displayText: 'Fees vary, check at the gate',
    },
    areaId: 'far-extra',
    onWayCorridor: false,
    roleLabel: 'far extra',
    accessRuleStatus: 'unconfirmed',
    accessNote: 'check access rules before you go',
    moodTags: ['Calm', 'Romantic', 'Curious'],
    carryFoodAndFuelNote: 'Carry food and fuel',
  },
];

export const OOTY_CURATED_PLACES: OotyCuratedPlace[] = [
  // Ooty food, cafes & bakeries (7)
  {
    id: 'ooty-willys-coffee-pub',
    name: "Willy's Coffee Pub",
    kind: 'cafe',
    areaTag: 'ooty',
    placement: 'ooty-nearby',
    pin: { lat: 11.4119993, lng: 76.708556, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'unknown',
    openEveryDay: true,
  },
  {
    id: 'ooty-shinkows',
    name: 'Shinkows Chinese Restaurant',
    kind: 'restaurant',
    areaTag: 'ooty',
    placement: 'ooty-nearby',
    pin: { lat: 11.411477, lng: 76.7027873, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'unconfirmed',
    closesAt: '16:30',
    reopensAt: '19:30',
    hoursBannerNote: 'Google shows a may be closed banner; hours unconfirmed',
  },
  {
    id: 'ooty-hotel-blue-hills',
    name: 'Hotel Blue Hills',
    kind: 'restaurant',
    areaTag: 'ooty',
    placement: 'ooty-nearby',
    pin: { lat: 11.4111111, lng: 76.7077778, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: false,
    positionNote: 'pin looks approximate, to verify',
    kindToConfirm: true,
    hoursStatus: 'unknown',
  },
  {
    id: 'ooty-moddys',
    name: 'Moddys Confectionery & Modern Stores',
    kind: 'bakery',
    areaTag: 'ooty',
    placement: 'ooty-nearby',
    pin: { lat: 11.4147433, lng: 76.7091102, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    closesAt: '21:00',
  },
  {
    id: 'ooty-coffee-house',
    name: 'Ooty Coffee House',
    kind: 'cafe',
    areaTag: 'ooty',
    placement: 'ooty-nearby',
    pin: { lat: 11.4082148, lng: 76.7043875, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    closesAt: '22:00',
    note: 'vegetarian cafe, 2nd floor Commercial Rd',
  },
  {
    id: 'ooty-nest-in-mist',
    name: 'Nest in Mist',
    kind: 'bakery',
    areaTag: 'ooty',
    placement: 'ooty-nearby',
    pin: { lat: 11.4353823, lng: 76.6698309, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'unknown',
    note: 'Indunagar; takeaway',
  },
  {
    id: 'ooty-vijaya-bakery',
    name: 'Vijaya Bakery & Coffee Bar',
    kind: 'bakery',
    areaTag: 'ooty',
    placement: 'ooty-nearby',
    pin: { lat: 11.4461785, lng: 76.6729238, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    closesAt: '20:30',
    note: 'Thalaikundha',
  },

  // Ooty fuel (2)
  {
    id: 'ooty-hill-bunk',
    name: 'Hill Bunk M. Viswanathan & Co',
    kind: 'fuel',
    areaTag: 'ooty',
    placement: 'ooty-nearby',
    pin: { lat: 11.4135971, lng: 76.6962519, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    is24Hours: true,
  },
  {
    id: 'ooty-indianoil-charing-cross',
    name: 'IndianOil Charing Cross',
    kind: 'fuel',
    areaTag: 'ooty',
    placement: 'ooty-nearby',
    pin: { lat: 11.4103099, lng: 76.7113945, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    closesAt: '22:00',
  },

  // Gudalur stops (4)
  {
    id: 'gudalur-malabar-restaurant',
    name: 'Malabar Restaurant',
    kind: 'restaurant',
    areaTag: 'gudalur',
    placement: 'on-the-way-lunch-stop',
    pin: { lat: 11.5162477, lng: 76.5059488, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    closesAt: '22:00',
    note: 'Kerala',
  },
  {
    id: 'gudalur-udupi-home',
    name: 'The Udupi Home',
    kind: 'restaurant',
    areaTag: 'gudalur',
    placement: 'on-the-way-lunch-stop',
    pin: { lat: 11.4975857, lng: 76.4934913, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    closesAt: '23:00',
    note: 'pure veg',
  },
  {
    id: 'gudalur-indianoil-bazaar',
    name: 'IndianOil Gudalur Bazaar',
    kind: 'fuel',
    areaTag: 'gudalur',
    placement: 'gudalur-fuel',
    pin: { lat: 11.5028088, lng: 76.4910999, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    is24Hours: true,
  },
  {
    id: 'gudalur-bharat-petroleum',
    name: 'Bharat Petroleum',
    kind: 'fuel',
    areaTag: 'gudalur',
    placement: 'gudalur-fuel',
    pin: { lat: 11.49594, lng: 76.46121, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    closesAt: '22:00',
    backupOnly: true,
    note: 'west of town, may be off route, backup only',
  },

  // Gundlupet route stops outside Ooty (3)
  {
    id: 'gundlupet-thalassery',
    name: 'Thalassery Restaurant',
    kind: 'restaurant',
    areaTag: 'gundlupet',
    placement: 'route-stop-outside-ooty',
    pin: { lat: 11.8161472, lng: 76.6848723, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    closesAt: '22:30',
    address: 'Mysuru-Ooty Rd, Gundlupete',
    note: 'Kerala restaurant',
  },
  {
    id: 'gundlupet-nandini-moo',
    name: 'Nandini Cafe Moo',
    kind: 'cafe',
    areaTag: 'gundlupet',
    placement: 'route-stop-outside-ooty',
    pin: { lat: 11.8159124, lng: 76.6849481, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    closesAt: '22:00',
    address: 'Mysuru-Ooty Rd, Gundlupete',
  },
  {
    id: 'gundlupet-bp-madarahalli',
    name: 'Bharat Petroleum, Madarahalli, Gundlupete',
    kind: 'fuel',
    areaTag: 'gundlupet',
    placement: 'route-stop-outside-ooty',
    pin: { lat: 11.8540422, lng: 76.6708016, source: 'google-maps', seenOn: '2026-12-10' },
    positionConfirmed: true,
    hoursStatus: 'known',
    is24Hours: true,
    note: 'On the Mysuru side of Gundlupet, about 4.5 km from the two Gundlupet restaurants',
  },
];

export const OOTY_AREAS: OotyAreaGroup[] = [
  {
    id: 'garden-side',
    label: 'Garden side',
    roleDescription: 'Botanical Garden, Rose Garden, St. Stephen\'s, Tea Factory (within ~10 min); Doddabetta add-on up the hill',
    placeIds: [
      'ooty-botanical',
      'ooty-rose-garden',
      'ooty-st-stephens-church',
      'ooty-tea-factory',
      'ooty-doddabetta',
    ],
  },
  {
    id: 'lake-side',
    label: 'Lake side',
    roleDescription: 'Ooty Lake Boat House; Pine Forest is 17 min from the lake and 20 min from Botanical',
    placeIds: ['ooty-boat-house'],
  },
  {
    id: 'corridor',
    label: 'On the way in or out',
    roleDescription: 'NH 181 corridor via Gudalur',
    placeIds: ['ooty-pine-forest', 'ooty-pykara', 'ooty-needle-rock'],
  },
  {
    id: 'far-extra',
    label: 'Far extra',
    roleDescription: 'Full-day detour, access unconfirmed',
    placeIds: ['ooty-avalanche'],
  },
  {
    id: 'gudalur',
    label: 'Gudalur',
    roleDescription: 'On-the-way lunch stops (>15 min from Needle Rock, do not qualify as nearby)',
    placeIds: ['gudalur-malabar-restaurant', 'gudalur-udupi-home'],
  },
];

export const OOTY_MEASURED_LEGS: OotyMeasuredLeg[] = [
  {
    fromId: 'ooty-botanical',
    toId: 'ooty-doddabetta',
    driveMinutes: 19,
    distanceKm: 6.7,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: false,
  },
  {
    fromId: 'ooty-botanical',
    toId: 'ooty-rose-garden',
    driveMinutes: 7,
    distanceKm: 1.4,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: false,
  },
  {
    fromId: 'ooty-botanical',
    toId: 'ooty-tea-factory',
    driveMinutes: 9,
    distanceKm: 3.3,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: false,
  },
  {
    fromId: 'ooty-tea-factory',
    toId: 'ooty-doddabetta',
    driveMinutes: 12,
    distanceKm: 4.2,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: false,
  },
  {
    fromId: 'ooty-botanical',
    toId: 'ooty-st-stephens-church',
    driveMinutes: 4,
    distanceKm: 1.0,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: false,
  },
  {
    fromId: 'ooty-boat-house',
    toId: 'ooty-rose-garden',
    driveMinutes: 12,
    distanceKm: 3.7,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: false,
  },
  {
    fromId: 'ooty-boat-house',
    toId: 'ooty-pine-forest',
    driveMinutes: 17,
    distanceKm: 8.3,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: false,
  },
  {
    fromId: 'ooty-pine-forest',
    toId: 'ooty-botanical',
    driveMinutes: 20,
    distanceKm: 9.3,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: false,
  },
  {
    fromId: 'ooty-pine-forest',
    toId: 'ooty-pykara',
    driveMinutes: 25,
    distanceKm: 14.5,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: true,
  },
  {
    fromId: 'ooty-boat-house',
    toId: 'ooty-pykara',
    driveMinutes: 43,
    distanceKm: 22.8,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: true,
  },
  {
    fromId: 'ooty-pykara',
    toId: 'ooty-needle-rock',
    driveMinutes: 36,
    distanceKm: 20.0,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: true,
  },
  {
    fromId: 'ooty-boat-house',
    toId: 'ooty-avalanche',
    driveMinutes: 66,
    distanceKm: 25.8,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: true,
    routeNote: 'routed via MDR1071 because the Emerald Lake Road is closed',
  },
  {
    fromId: 'ooty-needle-rock',
    toId: 'charing-cross',
    driveMinutes: 90,
    distanceKm: 42.2,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: true,
  },
  {
    fromId: 'ooty-needle-rock',
    toId: 'gudalur-malabar-restaurant',
    driveMinutes: 27,
    distanceKm: 11.8,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: true,
    routeNote: 'via NH 181; over 15 min so outside Needle Rock nearby list',
  },
  {
    fromId: 'ooty-needle-rock',
    toId: 'gudalur-udupi-home',
    driveMinutes: 17,
    distanceKm: 8.0,
    source: 'google-maps',
    seenOn: '2026-12-10',
    measuredOnly: true,
    routeNote: 'via NH 181; over 15 min so outside Needle Rock nearby list',
  },
];

export function computeOotyMoodAvailability(
  attractions: readonly OotyAttraction[] = OOTY_ATTRACTIONS,
  minPlaces: number = OOTY_MOOD_MIN_PLACES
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
  const availableMoods = OOTY_ALL_MOODS.filter(m => counts[m] >= minPlaces);
  const hiddenMoods = OOTY_ALL_MOODS.filter(m => counts[m] < minPlaces);
  return { counts, availableMoods, hiddenMoods };
}

export const OOTY_MOOD_AVAILABILITY = computeOotyMoodAvailability();

export function getOotyCompareSummary(
  numDays: number,
  ratingExplanation?: string,
  isNotRecommended?: boolean
): string {
  let base: string;
  if (numDays <= 1) {
    base =
      'About 15 hours or more of round-trip driving via Mysuru, Bandipur and Gudalur, plus the Bandipur night closure, make a 1-day trip impractical. Plan at least 2 to 4 days.';
  } else if (numDays === 2) {
    base =
      'About 7h 45m each way, up to 9h on busy days, via Mysuru, Bandipur and Gudalur. Doable for a quick 2-day visit, though the Bandipur night closure needs careful timing. 3 to 4 days recommended.';
  } else if (numDays === 3) {
    base =
      'Ideal duration for Ooty. Three days absorb the drive via Gudalur (about 7h 45m each way, up to 9h on busy days) and leave a full day for the hills.';
  } else if (numDays === 4) {
    base =
      'A great fit for 4 days via Gudalur, with two full middle days to explore Ooty at an unhurried pace.';
  } else {
    base =
      'A great fit for a longer trip via Gudalur, with full middle days to explore Ooty at an unhurried pace.';
  }
  return isNotRecommended && ratingExplanation ? `${base} Note: ${ratingExplanation}` : base;
}
