import { describe, expect, it } from 'vitest';
import { CORRIDOR_POLYLINES, CORRIDOR_POLYLINE_METADATA } from '../data/corridorPolylines';
import { DESTINATIONS } from '../data/destinations';
import { ROUTE_PLACES } from '../data/routePlaces';

const DESTINATION_PLACE_IDS: Record<string, string> = {
  'nandi-hills': 'dest-nandi',
  mysuru: 'dest-mysuru',
  'coorg-madikeri': 'dest-coorg',
  ooty: 'dest-ooty',
};

function haversineKm(a: readonly [number, number], b: readonly [number, number]): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function pointToSegmentKm(
  pt: readonly [number, number],
  a: readonly [number, number],
  b: readonly [number, number]
): number {
  const refLatRad = (((a[0] + b[0]) / 2) * Math.PI) / 180;
  const kmPerDegLat = 111.13292;
  const kmPerDegLng = 111.41284 * Math.cos(refLatRad);

  const bx = (b[1] - a[1]) * kmPerDegLng;
  const by = (b[0] - a[0]) * kmPerDegLat;
  const px = (pt[1] - a[1]) * kmPerDegLng;
  const py = (pt[0] - a[0]) * kmPerDegLat;

  const lenSq = bx * bx + by * by;
  if (lenSq === 0) return Math.hypot(px, py);
  const t = Math.max(0, Math.min(1, (px * bx + py * by) / lenSq));
  return Math.hypot(px - t * bx, py - t * by);
}

function minDistanceKmToPolyline(
  target: readonly [number, number],
  polyline: ReadonlyArray<readonly [number, number]>
): number {
  let best = Infinity;
  for (let i = 1; i < polyline.length; i++) {
    const d = pointToSegmentKm(target, polyline[i - 1], polyline[i]);
    if (d < best) best = d;
  }
  return best;
}

describe('Precomputed corridor polylines (R2)', () => {
  it('stores OSRM metadata, < 300 m deviation, 20-120 points, and explicit origin/destination pin anchors', () => {
    expect(CORRIDOR_POLYLINE_METADATA.source).toContain('router.project-osrm.org');
    expect(CORRIDOR_POLYLINE_METADATA.generatedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(CORRIDOR_POLYLINE_METADATA.attribution).toContain('OpenStreetMap');

    const originPlace = ROUTE_PLACES.find(p => p.id === 'origin-bengaluru');
    expect(originPlace).toBeDefined();
    const originCoord: readonly [number, number] = [originPlace!.latitude, originPlace!.longitude];

    for (const dest of DESTINATIONS) {
      const corridor = CORRIDOR_POLYLINES[dest.id];
      expect(corridor, `Missing corridor for ${dest.id}`).toBeDefined();
      expect(corridor.osrmDistanceKm, `${dest.id} osrmDistanceKm`).toBeGreaterThan(0);
      expect(corridor.maxDeviationMeters, `${dest.id} maxDeviationMeters`).toBeLessThan(300);
      expect(corridor.points.length, `${dest.id} point count`).toBeGreaterThanOrEqual(20);
      expect(corridor.points.length, `${dest.id} point count`).toBeLessThanOrEqual(120);

      expect(haversineKm(corridor.points[0], originCoord), `${dest.id} start`).toBeLessThanOrEqual(3);

      const mappedPlaceId = DESTINATION_PLACE_IDS[dest.id];
      expect(mappedPlaceId, `Missing mapped place id for ${dest.id}`).toBeDefined();
      const destPlace = ROUTE_PLACES.find(p => p.id === mappedPlaceId);
      expect(destPlace, `Mapped destination pin ${mappedPlaceId} not found in ROUTE_PLACES`).toBeDefined();
      const destCoord: readonly [number, number] = [destPlace!.latitude, destPlace!.longitude];
      expect(
        haversineKm(corridor.points[corridor.points.length - 1], destCoord),
        `${dest.id} end`
      ).toBeLessThanOrEqual(2);

      for (const [otherDestId, otherPlaceId] of Object.entries(DESTINATION_PLACE_IDS)) {
        if (otherDestId === dest.id) continue;
        const otherPlace = ROUTE_PLACES.find(p => p.id === otherPlaceId);
        expect(otherPlace, `Mapped destination pin ${otherPlaceId} not found in ROUTE_PLACES`).toBeDefined();
        const otherCoord: readonly [number, number] = [otherPlace!.latitude, otherPlace!.longitude];
        expect(
          haversineKm(corridor.points[corridor.points.length - 1], otherCoord),
          `${dest.id} end must not be within 2 km of ${otherDestId}`
        ).toBeGreaterThan(2);
      }
    }
  });

  it('keeps Ooty corridor on the Mysuru-Gundlupet-Gudalur highway and >= 3 km clear of Kalhatty', () => {
    const ootyPts = CORRIDOR_POLYLINES.ooty.points;
    const mysuruPlace = ROUTE_PLACES.find(p => p.id === DESTINATION_PLACE_IDS.mysuru)!;

    // Reuses Gundlupet & Gudalur coordinates from OOTY_GOOGLE_WAYPOINTS (src/utils/tripMapRouting.ts)
    // and Kalhatty probe coordinate { lat: 11.57, lng: 76.64 } from ../at48-shots-originals/ooty-data/check-ooty-osrm.mjs:9
    const mysuruCoord: readonly [number, number] = [mysuruPlace.latitude, mysuruPlace.longitude];
    const gundlupetCoord: readonly [number, number] = [11.8161, 76.6849];
    const gudalurCoord: readonly [number, number] = [11.5028, 76.4911];
    const kalhattyCoord: readonly [number, number] = [11.57, 76.64];

    expect(minDistanceKmToPolyline(mysuruCoord, ootyPts)).toBeLessThanOrEqual(1);
    expect(minDistanceKmToPolyline(gundlupetCoord, ootyPts)).toBeLessThanOrEqual(1);
    expect(minDistanceKmToPolyline(gudalurCoord, ootyPts)).toBeLessThanOrEqual(1);
    expect(minDistanceKmToPolyline(kalhattyCoord, ootyPts)).toBeGreaterThanOrEqual(3);
  });
});
