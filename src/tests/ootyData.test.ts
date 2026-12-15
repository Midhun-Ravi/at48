import { describe, expect, it } from 'vitest';
import {
  OOTY_AREAS,
  OOTY_ATTRACTIONS,
  OOTY_CURATED_PLACES,
  OOTY_MEASURED_LEGS,
  OOTY_MOOD_AVAILABILITY,
  OOTY_MOOD_MIN_PLACES,
  OOTY_ROUTE_BRIEF,
  computeOotyMoodAvailability,
} from '../data/ootyData';
import { getDestination } from '../data/destinations';

describe('Ooty v2 Structured Data Guards', () => {
  it('stores all 10 attractions with kept IDs, updated Google Maps pins (seenOn 2026-12-10), and policy flags', () => {
    expect(OOTY_ATTRACTIONS).toHaveLength(10);

    const byId = new Map(OOTY_ATTRACTIONS.map(a => [a.id, a]));
    expect([...byId.keys()]).toEqual([
      'ooty-botanical',
      'ooty-rose-garden',
      'ooty-boat-house',
      'ooty-tea-factory',
      'ooty-doddabetta',
      'ooty-pine-forest',
      'ooty-pykara',
      'ooty-needle-rock',
      'ooty-st-stephens-church',
      'ooty-avalanche',
    ]);

    // Existing repo place IDs & names are preserved cleanly
    const existingOoty = getDestination('ooty')!;
    expect(byId.get('ooty-botanical')?.name).toBe(existingOoty.activities[0].name);
    expect(byId.get('ooty-doddabetta')?.name).toBe(existingOoty.activities[1].name);

    // Botanical plus-code pin update (CP96+HH2)
    expect(byId.get('ooty-botanical')?.pin).toMatchObject({
      lat: 11.41889,
      lng: 76.71139,
      source: 'google-maps',
      seenOn: '2026-12-10',
    });

    // Doddabetta check-locally hours + summit context
    expect(byId.get('ooty-doddabetta')?.hours.allDays).toEqual({
      openTime: '08:00',
      closeTime: '17:00',
    });
    expect(byId.get('ooty-doddabetta')?.hours.checkLocally).toBe(true);
    expect(byId.get('ooty-doddabetta')?.hours.hoursContext).toBe(
      'Google lists {hours}, while travel blogs say 07:00 to 18:00'
    );

    // Avalanche lake pin + Eco Tourism office hours (~2 km away) & far-extra warning
    expect(byId.get('ooty-avalanche')?.pin.label).toBe('Avalanche Lake');
    expect(byId.get('ooty-avalanche')?.hours.checkLocally).toBe(true);
    expect(byId.get('ooty-avalanche')?.hours.hoursContext).toBe(
      'Eco Tourism office lists {hours}, about 2 km from the lake'
    );
    expect(byId.get('ooty-avalanche')?.roleLabel).toBe('far extra');
    expect(byId.get('ooty-avalanche')?.accessRuleStatus).toBe('unconfirmed');
    expect(byId.get('ooty-avalanche')?.accessNote).toBe('check access rules before you go');

    // Needle Rock arrival rule
    expect(byId.get('ooty-needle-rock')?.mustArriveBefore).toBe('17:00');

    // St. Stephen's split weekday vs Sunday hours
    expect(byId.get('ooty-st-stephens-church')?.hours.days).toBe('split');
    expect(byId.get('ooty-st-stephens-church')?.hours.monSat).toEqual({
      openTime: '09:30',
      closeTime: '17:30',
    });
    expect(byId.get('ooty-st-stephens-church')?.hours.sunday).toEqual({
      openTime: '09:00',
      closeTime: '14:30',
    });

    // Fees rule: only Rose Garden (₹100) and Tea Factory (₹20) list numeric official fees
    expect(byId.get('ooty-rose-garden')?.fee).toMatchObject({
      kind: 'official-listed',
      amountINR: 100,
      source: 'official-site',
      seenOn: '2026-12-10',
    });
    expect(byId.get('ooty-tea-factory')?.fee).toMatchObject({
      kind: 'official-listed',
      amountINR: 20,
      source: 'official-site',
      seenOn: '2026-12-10',
    });

    for (const attr of OOTY_ATTRACTIONS) {
      expect(attr.pin.source).toBe('google-maps');
      expect(attr.pin.seenOn).toBe('2026-12-10');
      expect(attr.hours.source).toBe('google-maps');
      expect(attr.hours.seenOn).toBe('2026-12-10');
      expect(attr.fee.seenOn).toBe('2026-12-10');
      if (attr.id !== 'ooty-rose-garden' && attr.id !== 'ooty-tea-factory') {
        expect(attr.fee.amountINR).toBeUndefined();
        expect(attr.fee.displayText).toBe('Fees vary, check at the gate');
      }
    }

    // Pykara, Avalanche & Needle Rock keep carry food and fuel note
    expect(byId.get('ooty-pykara')?.carryFoodAndFuelNote).toBe('Carry food and fuel');
    expect(byId.get('ooty-avalanche')?.carryFoodAndFuelNote).toBe('Carry food and fuel');
    expect(byId.get('ooty-needle-rock')?.carryFoodAndFuelNote).toBe('Carry food and fuel');

    // Pine Forest primary area = corridor, secondary proximity = lake-side; no duplicate IDs across OOTY_AREAS
    expect(byId.get('ooty-pine-forest')?.areaId).toBe('corridor');
    expect(byId.get('ooty-pine-forest')?.alsoNearAreaId).toBe('lake-side');
    const allAreaPlaceIds = OOTY_AREAS.flatMap(a => a.placeIds);
    expect(new Set(allAreaPlaceIds).size).toBe(allAreaPlaceIds.length);
  });

  it('stores 16 curated places (9 Ooty, 4 Gudalur, 3 Gundlupet), confirmed Vijaya Bakery pin, no ratings/reviews, and closes Gundlupet fuel gap', () => {
    expect(OOTY_CURATED_PLACES).toHaveLength(16);

    const byId = new Map(OOTY_CURATED_PLACES.map(p => [p.id, p]));

    for (const place of OOTY_CURATED_PLACES) {
      expect(place.pin.source).toBe('google-maps');
      expect(place.pin.seenOn).toBe('2026-12-10');
      expect('rating' in place).toBe(false);
      expect('reviewCount' in place).toBe(false);
      expect('photoUrl' in place).toBe(false);
    }

    // Vijaya Bakery confirmed pin (no position-to-confirm flag)
    const vijaya = byId.get('ooty-vijaya-bakery')!;
    expect(vijaya.pin.lat).toBe(11.4461785);
    expect(vijaya.pin.lng).toBe(76.6729238);
    expect(vijaya.positionConfirmed).toBe(true);
    expect(vijaya.closesAt).toBe('20:30');
    expect(vijaya.positionNote).toBeUndefined();

    // Hotel Blue Hills remains approximate & flagged
    expect(byId.get('ooty-hotel-blue-hills')?.positionConfirmed).toBe(false);
    // Shinkows hours unconfirmed
    expect(byId.get('ooty-shinkows')?.hoursStatus).toBe('unconfirmed');

    // Gudalur restaurants marked as on-the-way lunch stops outside nearby list
    expect(byId.get('gudalur-malabar-restaurant')?.placement).toBe('on-the-way-lunch-stop');
    expect(byId.get('gudalur-udupi-home')?.placement).toBe('on-the-way-lunch-stop');

    // Gundlupet route stops outside Ooty (2 dining + 1 fuel = gap closed)
    const gundlupetStops = OOTY_CURATED_PLACES.filter(p => p.areaTag === 'gundlupet');
    expect(gundlupetStops).toHaveLength(3);
    for (const stop of gundlupetStops) {
      expect(stop.placement).toBe('route-stop-outside-ooty');
    }
    const gundlupetFuel = byId.get('gundlupet-bp-madarahalli')!;
    expect(gundlupetFuel.kind).toBe('fuel');
    expect(gundlupetFuel.pin.lat).toBe(11.8540422);
    expect(gundlupetFuel.pin.lng).toBe(76.6708016);
    expect(gundlupetFuel.is24Hours).toBe(true);
    expect(OOTY_ROUTE_BRIEF.knownGaps.gundlupetFuelClosed).toBe(true);
    expect(OOTY_ROUTE_BRIEF.knownGaps.costs).toBe(
      'Highway fuel (₹5,700 at 12 km/L, ₹111.68/L) and NH 275 tolls (₹740) updated for 610 km round trip via Gudalur; local Ooty driving, Nilgiris entry/green tax, and meals remain outside base estimate.'
    );
  });

  it('records all 13 brief attraction legs plus the 2 Google-measured Needle Rock to Gudalur legs (>15 min)', () => {
    expect(OOTY_MEASURED_LEGS).toHaveLength(15);

    const gudalurLegs = OOTY_MEASURED_LEGS.filter(l => l.fromId === 'ooty-needle-rock' && l.toId.startsWith('gudalur-'));
    expect(gudalurLegs).toHaveLength(2);
    for (const leg of gudalurLegs) {
      expect(leg.driveMinutes).toBeGreaterThan(15);
      expect(leg.measuredOnly).toBe(true);
      expect(leg.source).toBe('google-maps');
    }

    const avalancheLeg = OOTY_MEASURED_LEGS.find(l => l.toId === 'ooty-avalanche');
    expect(avalancheLeg).toMatchObject({
      fromId: 'ooty-boat-house',
      driveMinutes: 66,
      distanceKm: 25.8,
      measuredOnly: true,
    });
    expect(avalancheLeg?.routeNote).toContain('MDR1071');

    // Gudalur lunch stops live in the Gudalur area
    const gudalurArea = OOTY_AREAS.find(a => a.id === 'gudalur');
    expect(gudalurArea?.placeIds).toEqual(['gudalur-malabar-restaurant', 'gudalur-udupi-home']);
  });

  it('applies the >= 3 tagged places mood data gate so Excited stays hidden for Ooty', () => {
    expect(OOTY_MOOD_MIN_PLACES).toBe(3);
    expect(OOTY_MOOD_AVAILABILITY.counts).toEqual({
      Calm: 6,
      Together: 8,
      Curious: 5,
      Romantic: 5,
      Excited: 1,
    });
    expect(OOTY_MOOD_AVAILABILITY.availableMoods).toEqual(['Calm', 'Together', 'Curious', 'Romantic']);
    expect(OOTY_MOOD_AVAILABILITY.hiddenMoods).toEqual(['Excited']);

    // Sanity check on the pure gate helper with fewer than 3 places
    const downgraded = computeOotyMoodAvailability(
      OOTY_ATTRACTIONS.filter(a => a.id === 'ooty-boat-house' || a.id === 'ooty-needle-rock')
    );
    expect(downgraded.availableMoods).toEqual([]);
    expect(downgraded.hiddenMoods).toContain('Excited');
    expect(downgraded.hiddenMoods).toContain('Together');
  });
});
