import { describe, expect, it } from 'vitest';
import {
  OOTY_ATTRACTIONS,
  OOTY_NEARBY_BY_ATTRACTION,
  OOTY_NEARBY_MAX_DISTANCE_KM,
  OOTY_NEARBY_MAX_DRIVE_MINUTES,
  getOotyNearbyFoodAndFuel,
} from '../data/ootyData';

describe('Ooty 5 km / 15 min nearby food and fuel rule (Commit 2)', () => {
  it('enforces <= 5 km and <= 15 min on all qualifying nearby places and excludes unconfirmed pins', () => {
    expect(OOTY_NEARBY_MAX_DISTANCE_KM).toBe(5);
    expect(OOTY_NEARBY_MAX_DRIVE_MINUTES).toBe(15);

    for (const attr of OOTY_ATTRACTIONS) {
      const info = getOotyNearbyFoodAndFuel(attr.id);
      expect(OOTY_NEARBY_BY_ATTRACTION[attr.id]).toBeDefined();

      for (const place of info.places) {
        expect(place.driveMinutes).toBeLessThanOrEqual(OOTY_NEARBY_MAX_DRIVE_MINUTES);
        expect(place.distanceKm).toBeLessThanOrEqual(OOTY_NEARBY_MAX_DISTANCE_KM);
        expect(place.verifiedForNearby).toBe(true);
        expect(place.placeId).not.toBe('ooty-hotel-blue-hills');
        expect(place.placeId.startsWith('gudalur-')).toBe(false);
        expect(place.placeId.startsWith('gundlupet-')).toBe(false);
      }
    }
  });

  it('reports "No food or fuel listed nearby" for Doddabetta, Pykara, Needle Rock, and Avalanche', () => {
    for (const emptyId of ['ooty-doddabetta', 'ooty-pykara', 'ooty-needle-rock', 'ooty-avalanche']) {
      const info = getOotyNearbyFoodAndFuel(emptyId);
      expect(info.places).toHaveLength(0);
      expect(info.note).toBe('No food or fuel listed nearby');
    }
  });
});
