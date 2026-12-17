import type { Destination } from '../types';
import { formatDuration, plural } from './formatters';

export interface RouteCoord {
  latitude: number;
  longitude: number;
}

/**
 * Google-checked coordinates keeping Ooty Google Maps directions on NH 181 via Gundlupet & Gudalur:
 * - Gundlupet: Thalassery Restaurant, Mysuru-Ooty Rd (src/data/ootyData.ts, seenOn 2026-12-10)
 * - Gudalur: IndianOil Gudalur Bazaar, NH 181 (src/data/ootyData.ts, seenOn 2026-12-10)
 */
export const OOTY_GOOGLE_WAYPOINTS: readonly RouteCoord[] = [
  { latitude: 11.8161472, longitude: 76.6848723 },
  { latitude: 11.5028088, longitude: 76.4910999 },
];

export function formatOsrmRouteSummary(distanceKm: number, planDriveMinutes: number): string {
  return `~${distanceKm} km · Plan drive ${formatDuration(planDriveMinutes)} (incl. 20% traffic cushion)`;
}

export function buildGoogleMapsDirectionsLabel(
  destinationId: string,
  waypointCount: number,
  selectedPitstopCount: number
): string {
  if (destinationId === 'ooty') {
    if (selectedPitstopCount === 0) {
      return 'Open Google Maps Directions (via Gundlupet & Gudalur) ↗';
    }
    return `Open Google Maps Directions (${plural(selectedPitstopCount, 'stop')}, via Gundlupet & Gudalur) ↗`;
  }
  return `Open Google Maps Directions (${waypointCount} stops) ↗`;
}

export function buildTripGoogleMapsUrl(
  destination: Pick<Destination, 'id' | 'name'>,
  selectedPitstopCoords: ReadonlyArray<RouteCoord>
): string {
  const origin = encodeURIComponent('MG Road, Bengaluru, Karnataka, India');
  const destQuery =
    destination.id === 'ooty' ? 'Ooty, Tamil Nadu, India' : `${destination.name}, Karnataka, India`;
  const dest = encodeURIComponent(destQuery);

  const waypointList: RouteCoord[] = [...selectedPitstopCoords];
  if (destination.id === 'ooty') {
    waypointList.push(...OOTY_GOOGLE_WAYPOINTS);
  }

  let url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=driving`;
  if (waypointList.length > 0) {
    url += `&waypoints=${encodeURIComponent(waypointList.map(w => `${w.latitude},${w.longitude}`).join('|'))}`;
  }
  return url;
}
