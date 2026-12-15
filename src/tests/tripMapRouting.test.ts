import { describe, it, expect } from 'vitest';
import {
  OOTY_GOOGLE_WAYPOINTS,
  buildTripGoogleMapsUrl,
  formatOsrmRouteSummary,
} from '../utils/tripMapRouting';

describe('Trip map routing helpers (Commit 2)', () => {
  it('formats route summary with plan drive time and 20% cushion without OSRM free-flow time', () => {
    const ootySummary = formatOsrmRouteSummary(305, 468);
    expect(ootySummary).toBe('~305 km · Plan drive 7h 48m (incl. 20% traffic cushion)');
    expect(ootySummary).not.toContain('4h 5m');
    expect(ootySummary).not.toContain('free-flow');

    const mysuruSummary = formatOsrmRouteSummary(145, 234);
    expect(mysuruSummary).toBe('~145 km · Plan drive 3h 54m (incl. 20% traffic cushion)');
    expect(mysuruSummary).not.toContain('1h 59m');
  });

  it('builds Ooty Google Maps directions link with Tamil Nadu destination and Gundlupet + Gudalur waypoints after any pitstops', () => {
    const urlNoPitstops = buildTripGoogleMapsUrl({ id: 'ooty', name: 'Ooty' }, []);
    expect(urlNoPitstops).toBe(
      `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
        'MG Road, Bengaluru, Karnataka, India'
      )}&destination=${encodeURIComponent(
        'Ooty, Tamil Nadu, India'
      )}&travelmode=driving&waypoints=${encodeURIComponent(
        '11.8161472,76.6848723|11.5028088,76.4910999'
      )}`
    );
    expect(urlNoPitstops).not.toContain('Ooty%2C%20Karnataka');

    const maddur = { latitude: 12.6232558, longitude: 77.0983831 };
    const urlWithPitstop = buildTripGoogleMapsUrl({ id: 'ooty', name: 'Ooty' }, [maddur]);
    expect(urlWithPitstop).toContain(
      `&waypoints=${encodeURIComponent(
        '12.6232558,77.0983831|11.8161472,76.6848723|11.5028088,76.4910999'
      )}`
    );
    expect(OOTY_GOOGLE_WAYPOINTS).toHaveLength(2);
  });

  it('keeps Mysuru and other non-Ooty Google Maps directions URLs byte-identical to original behavior', () => {
    const mysuruNoPitstops = buildTripGoogleMapsUrl({ id: 'mysuru', name: 'Mysuru' }, []);
    expect(mysuruNoPitstops).toBe(
      'https://www.google.com/maps/dir/?api=1&origin=MG%20Road%2C%20Bengaluru%2C%20Karnataka%2C%20India&destination=Mysuru%2C%20Karnataka%2C%20India&travelmode=driving'
    );

    const maddur = { latitude: 12.6232558, longitude: 77.0983831 };
    const mysuruWithPitstop = buildTripGoogleMapsUrl({ id: 'mysuru', name: 'Mysuru' }, [maddur]);
    expect(mysuruWithPitstop).toBe(
      'https://www.google.com/maps/dir/?api=1&origin=MG%20Road%2C%20Bengaluru%2C%20Karnataka%2C%20India&destination=Mysuru%2C%20Karnataka%2C%20India&travelmode=driving&waypoints=12.6232558%2C77.0983831'
    );
  });
});
