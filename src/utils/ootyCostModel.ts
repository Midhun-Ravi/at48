export type CostInputKind = 'official' | 'listing' | 'assumption';

export interface CostModelInput<T = number> {
  value: T;
  unit: string;
  source: string;
  sourceUrl?: string;
  checkedOn: string;
  kind: CostInputKind;
  note?: string;
}

export const OOTY_COST_INPUTS = {
  roundTripKm: {
    value: 610,
    unit: 'km',
    source: 'Google Maps route check (305 km one way via Mysuru, Bandipur and Gudalur)',
    checkedOn: '2026-12-10',
    kind: 'listing',
  },
  petrolPricePerLitreINR: {
    value: 111.68,
    unit: 'INR/L',
    source: 'Business Today petrol price page (Bengaluru listing seen Oct 2026)',
    sourceUrl: 'https://www.businesstoday.in/fuel-price/petrol-price-in-bangalore-today',
    checkedOn: '2026-12-15',
    kind: 'listing',
  },
  planningMileageKmPerLitre: {
    value: 12,
    unit: 'km/L',
    source: 'Planning assumption for mixed highway and ghat driving (range 10 to 14 km/L)',
    checkedOn: '2026-12-15',
    kind: 'assumption',
  },
  mileageLowKmPerLitre: {
    value: 14,
    unit: 'km/L',
    source: 'Higher-efficiency bound for mileage range',
    checkedOn: '2026-12-15',
    kind: 'assumption',
  },
  mileageHighKmPerLitre: {
    value: 10,
    unit: 'km/L',
    source: 'Lower-efficiency ghat-climb bound for mileage range',
    checkedOn: '2026-12-15',
    kind: 'assumption',
  },
  expresswayTollPerSingleJourneyINR: {
    value: 370,
    unit: 'INR',
    source:
      'NHAI Bengaluru-Mysuru expressway revision effective 21 Jul 2026 (₹185 Bengaluru-Nidaghatta + ₹185 Nidaghatta-Mysuru)',
    sourceUrl:
      'https://newskarnataka.com/bengaluru/bengaluru-mysuru-toll-charges-hiked-again-in-just-three-months-2/24072026/',
    checkedOn: '2026-12-15',
    kind: 'listing',
    note: 'Corroborated via Asianet Newsable (https://newsable.asianetnews.com/karnataka-news/bengaluru-mysuru-expressway-toll-increased-for-second-time-in-three-months-articleshow-gun9zke); NHAI notification not opened directly.',
  },
  expresswaySingleJourneysCount: {
    value: 2,
    unit: 'journeys',
    source: 'Two single expressway journeys for multi-day round trips (no 24h return discount)',
    checkedOn: '2026-12-15',
    kind: 'assumption',
  },
  stayPerNightINR: {
    value: 5000,
    unit: 'INR/night',
    source: 'Twin-sharing stay planning assumption',
    checkedOn: '2026-10-24',
    kind: 'assumption',
  },
  botanicalEntryINR: {
    value: 50,
    unit: 'INR/person',
    source: 'Default itinerary planning estimate',
    checkedOn: '2026-10-24',
    kind: 'assumption',
  },
  doddabettaEntryINR: {
    value: 30,
    unit: 'INR/person',
    source: 'Default itinerary planning estimate',
    checkedOn: '2026-10-24',
    kind: 'assumption',
  },
} as const satisfies Record<string, CostModelInput>;

export const OOTY_EXCLUDED_COST_DISCLOSURES = {
  localDriving: 'Local driving inside Ooty is not included in the base highway estimate.',
  nilgirisEntryOrGreenTax:
    'Nilgiris entry/green tax charges (unofficial listings say about ₹150 to ₹300 per car) are not included.',
  mealsAndShopping: 'Meals and personal shopping are excluded.',
} as const;

export function roundToNearest50(amount: number): number {
  return Math.round(amount / 50) * 50;
}

export function computeFuelINR(
  roundTripKm: number,
  mileageKmPerLitre: number,
  petrolPricePerLitreINR: number
): number {
  return roundToNearest50((roundTripKm / mileageKmPerLitre) * petrolPricePerLitreINR);
}

export function computeExpresswayTollsINR(
  tollPerSingleJourneyINR: number,
  journeysCount: number
): number {
  return tollPerSingleJourneyINR * journeysCount;
}

export const OOTY_ROUND_TRIP_FUEL_INR = computeFuelINR(
  OOTY_COST_INPUTS.roundTripKm.value,
  OOTY_COST_INPUTS.planningMileageKmPerLitre.value,
  OOTY_COST_INPUTS.petrolPricePerLitreINR.value
);

export const OOTY_FUEL_LOW_INR = computeFuelINR(
  OOTY_COST_INPUTS.roundTripKm.value,
  OOTY_COST_INPUTS.mileageLowKmPerLitre.value,
  OOTY_COST_INPUTS.petrolPricePerLitreINR.value
);

export const OOTY_FUEL_HIGH_INR = computeFuelINR(
  OOTY_COST_INPUTS.roundTripKm.value,
  OOTY_COST_INPUTS.mileageHighKmPerLitre.value,
  OOTY_COST_INPUTS.petrolPricePerLitreINR.value
);

export const OOTY_ROUND_TRIP_TOLLS_INR = computeExpresswayTollsINR(
  OOTY_COST_INPUTS.expresswayTollPerSingleJourneyINR.value,
  OOTY_COST_INPUTS.expresswaySingleJourneysCount.value
);

export function computeOotyPerPersonRange(
  baseTripTotalINR: number,
  partySize: number,
  vehicleCount: number
): { perPersonLowINR: number; perPersonHighINR: number } {
  const lowTotalINR =
    baseTripTotalINR - (OOTY_ROUND_TRIP_FUEL_INR - OOTY_FUEL_LOW_INR) * vehicleCount;
  const highTotalINR =
    baseTripTotalINR + (OOTY_FUEL_HIGH_INR - OOTY_ROUND_TRIP_FUEL_INR) * vehicleCount;
  return {
    perPersonLowINR: Math.round(lowTotalINR / partySize),
    perPersonHighINR: Math.round(highTotalINR / partySize),
  };
}

export function formatOotyCostBasisText(): string {
  const km = OOTY_COST_INPUTS.roundTripKm.value;
  const mileage = OOTY_COST_INPUTS.planningMileageKmPerLitre.value;
  const petrol = OOTY_COST_INPUTS.petrolPricePerLitreINR.value;
  return `About ${km} km round trip at about ${mileage} km/L and ₹${petrol}/L (checked Dec 2026). Bengaluru–Mysuru expressway tolls are included. Local driving in Ooty, Nilgiris entry charges and meals are not.`;
}

export function formatOotyCostRangeText(
  perPersonLowINR: number,
  perPersonHighINR: number
): string {
  return `About ₹${perPersonLowINR.toLocaleString('en-IN')}–₹${perPersonHighINR.toLocaleString(
    'en-IN'
  )} per person depending on your car's mileage (meals and shopping excluded).`;
}
