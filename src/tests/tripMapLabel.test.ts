import { describe, it, expect } from 'vitest';
import { buildGoogleMapsDirectionsLabel } from '../utils/tripMapRouting';

describe('TripMap Google Maps directions footer label', () => {
  it('shows Ooty route via Gundlupet & Gudalur for 0 pitstops and pluralized count for >= 1 pitstops', () => {
    expect(buildGoogleMapsDirectionsLabel('ooty', 2, 0)).toBe(
      'Open Google Maps Directions (via Gundlupet & Gudalur) ↗'
    );
    expect(buildGoogleMapsDirectionsLabel('ooty', 3, 1)).toBe(
      'Open Google Maps Directions (1 stop, via Gundlupet & Gudalur) ↗'
    );
    expect(buildGoogleMapsDirectionsLabel('ooty', 4, 2)).toBe(
      'Open Google Maps Directions (2 stops, via Gundlupet & Gudalur) ↗'
    );
  });

  it('keeps Mysuru and all non-Ooty destinations byte-identical to today', () => {
    expect(buildGoogleMapsDirectionsLabel('mysuru', 2, 0)).toBe(
      'Open Google Maps Directions (2 stops) ↗'
    );
    expect(buildGoogleMapsDirectionsLabel('mysuru', 3, 1)).toBe(
      'Open Google Maps Directions (3 stops) ↗'
    );
    expect(buildGoogleMapsDirectionsLabel('coorg-madikeri', 2, 0)).toBe(
      'Open Google Maps Directions (2 stops) ↗'
    );
    expect(buildGoogleMapsDirectionsLabel('nandi-hills', 2, 0)).toBe(
      'Open Google Maps Directions (2 stops) ↗'
    );
  });
});
