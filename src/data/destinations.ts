import type { Destination, Evidence } from '../types';
import {
  OOTY_ROUND_TRIP_FUEL_INR,
  OOTY_ROUND_TRIP_TOLLS_INR,
} from '../utils/ootyCostModel.js';

const ASSUMPTION = (note: string): Evidence => ({ level: 'assumption', note });
const OFFICIAL = (sourceUrl: string, note?: string): Evidence => ({
  level: 'official', sourceUrl, checkedOn: '2026-10-24', note,
});

// IMPORTANT: drive times/distances and all prices below are DECLARED PLANNING
// ASSUMPTIONS inherited from PRD; NOT traffic API results or live quotes.
// Attraction opening hours marked official were checked against the linked source.
export const DESTINATIONS: Destination[] = [
  {
    id: 'nandi-hills', name: 'Nandi Hills', oneWayDistanceKm: 62,
    baselineOneWayDriveMinutes: 105, routeName: 'NH 44 / Bellary Road',
    drivingEvidence: ASSUMPTION('105 min MG Road one-way planning baseline; check Maps before travel.'),
    approximateRoundTripFuelINR: 1200, approximateRoundTripTollsINR: 230,
    approximateOneNightStayINR: 3500,
    pricingEvidence: ASSUMPTION('Fuel, toll and one-night stay are illustrative INR estimates, not live quotes.'),
    activities: [
      {
        id: 'nandi-viewpoint', name: 'Nandi Hills Viewpoint', durationMinutes: 120,
        openTime: '06:00', closeTime: '18:00', costPerPersonINR: 20,
        isOptional: false, priority: 1, localTransferMinutes: 15,
        openingHoursEvidence: OFFICIAL('https://karnatakatourism.org/en/attractions/nandi-hills/', 'Tourism site lists 06:00–18:00.'),
        costEvidence: ASSUMPTION('₹20 used as illustrative ticket; check current fee.'),
      },
      {
        id: 'nandi-temple', name: 'Bhoga Nandeeshwara Temple', durationMinutes: 60,
        openTime: '06:00', closeTime: '19:00', costPerPersonINR: 0,
        isOptional: true, priority: 2, localTransferMinutes: 30,
        openingHoursEvidence: ASSUMPTION('Hours not verified for this release.'),
        costEvidence: ASSUMPTION('Assumed free entry; verify before travel.'),
      },
    ],
  },
  {
    id: 'mysuru', name: 'Mysuru', oneWayDistanceKm: 145,
    baselineOneWayDriveMinutes: 195, routeName: 'NH 275 / Bengaluru–Mysuru Expressway',
    drivingEvidence: ASSUMPTION('195 min MG Road one-way planning baseline; route is not a live ETA.'),
    approximateRoundTripFuelINR: 2800, approximateRoundTripTollsINR: 660,
    approximateOneNightStayINR: 3800,
    pricingEvidence: ASSUMPTION('Fuel, toll and stay estimates from planning draft; not live quotes.'),
    activities: [
      {
        id: 'mysuru-palace', name: 'Mysore Palace', durationMinutes: 150,
        openTime: '10:00', closeTime: '17:30', lastEntryTime: '17:00',
        costPerPersonINR: 120, isOptional: false, priority: 1, localTransferMinutes: 30,
        openingHoursEvidence: OFFICIAL('https://karnatakatourism.org/en/attractions/mysuru-palace/', '10:00–17:30; last entry 17:00.'),
        costEvidence: ASSUMPTION('Tourism page contains conflicting fee figures; ₹120 is a provisional planning estimate.'),
      },
      {
        id: 'mysuru-market', name: 'Devaraja Market Walk', durationMinutes: 60,
        openTime: '09:00', closeTime: '20:00', costPerPersonINR: 0,
        isOptional: true, priority: 2, localTransferMinutes: 30,
        openingHoursEvidence: ASSUMPTION('Market visit 09:00–20:00 is a planning window, not verified official hours.'),
        costEvidence: ASSUMPTION('Free walk; purchases excluded.'),
      },
    ],
  },
  {
    id: 'coorg-madikeri', name: 'Coorg / Madikeri', oneWayDistanceKm: 252,
    baselineOneWayDriveMinutes: 345, routeName: 'NH 275 via Mysuru and Kushalnagar',
    drivingEvidence: ASSUMPTION('345 min one-way MG Road planning baseline; not real-time traffic.'),
    approximateRoundTripFuelINR: 4800, approximateRoundTripTollsINR: 660,
    approximateOneNightStayINR: 4500,
    pricingEvidence: ASSUMPTION('Fuel, toll and stay are illustrative estimates.'),
    activities: [
      {
        id: 'coorg-abbey', name: 'Abbey Falls', durationMinutes: 90,
        openTime: '09:00', closeTime: '17:00', costPerPersonINR: 50,
        isOptional: false, priority: 1, localTransferMinutes: 30,
        openingHoursEvidence: OFFICIAL('https://karnatakatourism.org/en/attractions/abbey-falls', 'Entry open 09:00–17:00; ticket counter cutoff not verified.'),
        costEvidence: ASSUMPTION('₹50 assumed; verify actual entry fee.'),
      },
      {
        id: 'coorg-raja', name: "Raja's Seat", durationMinutes: 60,
        openTime: '09:00', closeTime: '20:00', costPerPersonINR: 40,
        isOptional: true, priority: 2, localTransferMinutes: 30,
        openingHoursEvidence: OFFICIAL('https://karnatakatourism.org/en/destinations/coorg/', 'Destination page lists 09:00–20:00.'),
        costEvidence: ASSUMPTION('₹40 is an illustrative entry fee.'),
      },
    ],
  },
  {
    id: 'ooty', name: 'Ooty', oneWayDistanceKm: 305,
    baselineOneWayDriveMinutes: 390, routeName: 'Mysuru, Bandipur and Gudalur',
    drivingEvidence: ASSUMPTION('Planning estimate: 390 min base (6h 30m) one-way from MG Road via Mysuru, Bandipur and Gudalur; with the 20% buffer about 7h 48m. Busy days can reach 9h. Not a live ETA.'),
    honestDriveRangeLabel: 'about 7h 45m, up to 9h on busy days',
    beforeYouGoNote: 'Route is via Gudalur. The Kalhatty road is reported closed to non-local vehicles, so check current rules before you go.',
    approximateRoundTripFuelINR: OOTY_ROUND_TRIP_FUEL_INR,
    approximateRoundTripTollsINR: OOTY_ROUND_TRIP_TOLLS_INR,
    approximateOneNightStayINR: 5000,
    pricingEvidence: {
      level: 'assumption',
      checkedOn: '2026-12-15',
      note: 'Derived from 610 km round trip at 12 km/L and ₹111.68/L (₹5,700 fuel) plus two NH 275 single journeys (₹740 tolls); local driving, Nilgiris entry charges and meals excluded.',
    },
    activities: [
      {
        id: 'ooty-botanical', name: 'Government Botanical Garden', durationMinutes: 120,
        openTime: '08:00', closeTime: '18:30', costPerPersonINR: 50,
        isOptional: false, priority: 1, localTransferMinutes: 30,
        openingHoursEvidence: {
          level: 'assumption',
          checkedOn: '2026-12-10',
          note: 'Reconciled with Google Maps place listing seen Dec 2026 (08:00–18:30); check locally before travel.',
        },
        costEvidence: ASSUMPTION('₹50 planning estimate; verify current fees.'),
      },
      {
        id: 'ooty-doddabetta', name: 'Doddabetta Peak Viewpoint', durationMinutes: 90,
        openTime: '08:00', closeTime: '18:00', costPerPersonINR: 30,
        isOptional: true, priority: 2, localTransferMinutes: 45,
        openingHoursEvidence: {
          level: 'assumption',
          checkedOn: '2026-12-10',
          note: 'Google summit listing shows 08:00–17:00 while travel blogs list 07:00–18:00; engine uses wider 08:00–18:00 window and UI soft warnings surface the 17:00 cutoff.',
        },
        costEvidence: ASSUMPTION('₹30 illustrative ticket.'),
      },
    ],
    routeRestriction: {
      name: 'Bandipur nighttime road restriction',
      startTime: '21:00', endTime: '06:00',
      outboundCheckpointOffsetMinutes: 318, inboundCheckpointOffsetMinutes: 188,
      checkpointTraversalMinutes: 31,
      offsetEvidence: {
        level: 'assumption',
        checkedOn: '2026-12-15',
        note: 'Google-measured (car): outbound 265 min (Bangalore Palace 245m + Thalassery to Bandipur Forest Entry Checkpost NH 181 20m), inbound 157 min (Charing Cross–Needle Rock 90m + Needle Rock–Kakkanallah 67m), traversal 26 min (checkpost to Kakkanallah, 46m - 20m); stored x1.2 (318 / 188 / 31) to match the engine 1.2x drive clock (scheduler does not scale offsets). Bachahalli pin on NH 766 was NOT used. Advisory only.',
      },
      // Note: 31-min traversal makes POTENTIAL_NIGHT_CURFEW fire for crossings after ~20:30.
      restrictionEvidence: {
        level: 'assumption',
        sourceUrl: 'https://karnatakatourism.org/en/attractions/bandipura-wildlife-sanctuary/',
        checkedOn: '2026-12-15',
        note: '21:00–06:00 model window kept. Google listings (reported / Google listing, not official) checked Dec 2026 show Karnataka NH 181 Bandipur Forest Entry Checkpost (plus code MJVP+G7V, ~11.6938, 76.6357) closing 9:00 pm and Tamil Nadu Mudumalai (Kakkanallah) post closing 8:30 pm.',
      },
    },
  },
];

export const getDestination = (id: string): Destination | undefined =>
  DESTINATIONS.find((destination) => destination.id === id);
