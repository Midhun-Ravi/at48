import { useEffect, useMemo, useState } from 'react';
import { Map, MapPin, Route, TriangleAlert } from 'lucide-react';
import L from 'leaflet';
import type { LatLngBoundsExpression } from 'leaflet';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, Polyline, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

import type { Destination, FeasibilityResult, UserConstraints } from '../types';
import { getPlacesForDestination, type RoutePlace } from '../data/routePlaces';
import { formatDuration, formatTimelineTime } from '../utils/formatters';
import { MAP_COLORS, type MapPinStyle } from '../styles/mapColors';
import Card from './ui/Card';

/** Diamond glyph DivIcon so attraction markers stay visually distinct from circular highway pitstops & city halos. */
const ATTRACTION_DIAMOND_ICON = L.divIcon({
  className: '',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
  popupAnchor: [0, -8],
  html: `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,1 15,8 8,15 1,8" fill="${MAP_COLORS.attraction.fillColor}" fill-opacity="${MAP_COLORS.attraction.fillOpacity}" stroke="${MAP_COLORS.attraction.color}" stroke-width="${MAP_COLORS.attraction.weight}" stroke-linejoin="round" /></svg>`,
});

interface TripMapProps {
  destination: Destination;
  inputs: UserConstraints;
  result: FeasibilityResult;
  onTogglePitstop?: (pitstopId: string) => void;
}

interface RouteState {
  status: 'idle' | 'loading' | 'success' | 'fallback';
  geometry: Array<[number, number]> | null;
  distanceKm: number | null;
  durationMinutes: number | null;
  error?: string;
}

/**
 * Bounds fitter that automatically updates the Leaflet viewport
 * whenever the selected destination, stops, or route geometry changes.
 */
function MapFitter({ bounds }: { bounds: LatLngBoundsExpression }) {
  const map = useMap();
  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds, { padding: [35, 35], maxZoom: 13 });
    }
  }, [map, bounds]);
  return null;
}

export default function TripMap({
  destination,
  inputs,
  result,
  onTogglePitstop,
}: TripMapProps) {
  const [tileError, setTileError] = useState(false);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [routeState, setRouteState] = useState<RouteState>({
    status: 'idle',
    geometry: null,
    distanceKm: null,
    durationMinutes: null,
  });

  const places = useMemo(() => getPlacesForDestination(destination.id), [destination.id]);
  const selectedPitstops = inputs.selectedPitstopIds ?? [];

  // Determine key ordered waypoints: origin -> selected pitstops -> destination
  const waypoints = useMemo<RoutePlace[]>(() => {
    const list: RoutePlace[] = [];
    const origin = places.find(p => p.type === 'origin');
    if (origin) list.push(origin);

    for (const stopId of selectedPitstops) {
      const stop = places.find(p => p.pitstopId === stopId);
      if (stop) list.push(stop);
    }

    const destPlace = places.find(p => p.type === 'destination');
    if (destPlace) list.push(destPlace);

    return list;
  }, [places, selectedPitstops]);

  // Fetch road-following route from OSRM demo API with graceful offline fallback
  useEffect(() => {
    if (waypoints.length < 2) return;

    let isMounted = true;
    const controller = new AbortController();

    const fetchRoute = async () => {
      setRouteState(prev => ({ ...prev, status: 'loading' }));
      try {
        const coordsStr = waypoints.map(w => `${w.longitude},${w.latitude}`).join(';');
        const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`;

        const response = await fetch(osrmUrl, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });

        if (!response.ok) {
          throw new Error(`OSRM API error: HTTP ${response.status}`);
        }

        const data = await response.json();
        const route = data.routes?.[0];

        if (!route?.geometry?.coordinates) {
          throw new Error('No route geometry returned');
        }

        // Coordinates from GeoJSON are [lon, lat]; Leaflet expects [lat, lon]
        const latLngs: Array<[number, number]> = route.geometry.coordinates.map(
          ([lon, lat]: [number, number]) => [lat, lon] as [number, number]
        );

        if (isMounted) {
          setRouteState({
            status: 'success',
            geometry: latLngs,
            distanceKm: Math.round(route.distance / 1000),
            durationMinutes: Math.round(route.duration / 60),
          });
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        // On network error, sandbox block, or API down: fall back safely to verified coordinate markers
        setRouteState({
          status: 'fallback',
          geometry: null,
          distanceKm: null,
          durationMinutes: null,
          error: err instanceof Error ? err.message : 'Offline or provider unavailable',
        });
      }
    };

    fetchRoute();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [waypoints]);

  // Calculate bounding box for all relevant markers and road geometry
  const bounds = useMemo<LatLngBoundsExpression>(() => {
    if (routeState.geometry && routeState.geometry.length > 0) {
      return L.latLngBounds(routeState.geometry);
    }
    if (places.length === 0) {
      return [
        [12.9756, 77.6066],
        [12.3052, 76.6552],
      ];
    }
    const coords = places.map(p => [p.latitude, p.longitude] as [number, number]);
    return L.latLngBounds(coords);
  }, [places, routeState.geometry]);

  // Construct official Google Maps directions URL with active waypoints
  const googleMapsUrl = useMemo(() => {
    const origin = encodeURIComponent('MG Road, Bengaluru, Karnataka, India');
    const dest = encodeURIComponent(`${destination.name}, Karnataka, India`);
    const waypointStops: string[] = [];

    // Add selected pitstop coordinates as official waypoints
    for (const stopId of selectedPitstops) {
      const stopPlace = places.find(p => p.pitstopId === stopId);
      if (stopPlace) {
        waypointStops.push(`${stopPlace.latitude},${stopPlace.longitude}`);
      }
    }

    let url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=driving`;
    if (waypointStops.length > 0) {
      url += `&waypoints=${encodeURIComponent(waypointStops.join('|'))}`;
    }
    return url;
  }, [destination.name, selectedPitstops, places]);

  return (
    <Card surface="white" padding="md" className="space-y-3 text-ink">
      {/* Header and Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-ink">Interactive Trip Route & Stops</h2>
            <span className="rounded-full bg-surface-peach border border-border px-2.5 py-0.5 text-xs font-bold text-ink">
              Verified Pins
            </span>
            {routeState.status === 'success' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-peach border border-border px-2.5 py-0.5 text-xs font-bold text-brand-strong">
                <Route className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" /> Road Geometry
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            Geographically grounded markers for origin, destination, attractions, and highway stops.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <div className="inline-flex rounded-lg border border-border bg-surface-peach p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`relative rounded-md px-3 py-1 font-semibold transition-all cursor-pointer after:content-[''] after:absolute after:inset-x-0 after:top-1/2 after:-translate-y-1/2 after:min-h-[44px] ${
                viewMode === 'map' ? 'bg-brand-strong text-white shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              Map View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`relative rounded-md px-3 py-1 font-semibold transition-all cursor-pointer after:content-[''] after:absolute after:inset-x-0 after:top-1/2 after:-translate-y-1/2 after:min-h-[44px] ${
                viewMode === 'list' ? 'bg-brand-strong text-white shadow-xs' : 'text-muted hover:text-ink'
              }`}
            >
              Stop List
            </button>
          </div>
        </div>
      </div>

      {/* Road Geometry or Fallback Notification Badge */}
      {routeState.status === 'success' && routeState.distanceKm && (
        <div className="rounded-xl bg-surface-peach border border-border p-2.5 text-xs text-ink flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <Route className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong>Road Route via OSRM:</strong> ~{routeState.distanceKm} km · ~{formatDuration(routeState.durationMinutes ?? 0)} driving time
            </span>
          </div>
          <span className="text-xs text-muted shrink-0">OpenStreetMap Road Graph</span>
        </div>
      )}

      {routeState.status === 'fallback' && (
        <div className="rounded-xl bg-surface-peach border border-border p-2.5 text-xs text-muted flex items-start justify-between">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong>Verified Waypoint Pins Active:</strong> Road routing service unavailable or offline; open Google Maps for step-by-step turn guidance.
            </span>
          </div>
        </div>
      )}

      {/* Map View */}
      {viewMode === 'map' && !tileError && (
        <div className="relative w-full overflow-hidden rounded-xl border border-border bg-surface-peach">
          <div className="h-72 sm:h-96 w-full">
            <MapContainer
              bounds={bounds}
              scrollWheelZoom={false}
              className="h-full w-full z-0 text-ink"
              style={{ minHeight: '280px' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={19}
                eventHandlers={{
                  tileerror: () => setTileError(true),
                }}
              />

              <MapFitter bounds={bounds} />

              {/* Road-following Polyline with white casing so route line stands out on OSM roads */}
              {routeState.geometry && (
                <>
                  <Polyline
                    positions={routeState.geometry}
                    pathOptions={{
                      color: MAP_COLORS.routeCasing,
                      weight: 7.5,
                      opacity: 0.9,
                      lineJoin: 'round',
                    }}
                  />
                  <Polyline
                    positions={routeState.geometry}
                    pathOptions={{
                      color: MAP_COLORS.routePolyline,
                      weight: 4,
                      opacity: 0.92,
                      lineJoin: 'round',
                    }}
                  />
                </>
              )}

              {places.map(place => {
                const isPitstop = place.type === 'pitstop';
                const isSelectedPitstop = isPitstop && place.pitstopId && selectedPitstops.includes(place.pitstopId);
                const isOrigin = place.type === 'origin';
                const isDestination = place.type === 'destination';
                const isStay = place.type === 'stay';
                const isAttraction = place.type === 'attraction';

                // Look up scheduled timetable block if applicable
                const scheduledEntry = result.timeline.find(t => {
                  if (place.activityId && t.activityId === place.activityId) return true;
                  if (place.pitstopId && t.category === 'PITSTOP' && t.label.includes(place.shortName)) return true;
                  return false;
                });

                // Distinct CircleMarker styling per place type (non-verdict palette + varied size/ring/fill)
                let pinStyle: MapPinStyle = MAP_COLORS.defaultPin;

                if (isOrigin) {
                  pinStyle = MAP_COLORS.origin;
                } else if (isDestination) {
                  pinStyle = MAP_COLORS.destination;
                } else if (isPitstop) {
                  pinStyle = isSelectedPitstop
                    ? MAP_COLORS.pitstopSelected
                    : MAP_COLORS.pitstopUnselected;
                } else if (isAttraction) {
                  pinStyle = MAP_COLORS.attraction;
                } else if (isStay) {
                  pinStyle = MAP_COLORS.stay;
                }

                const markerPopup = (
                  <Popup className="at48-marker-popup">
                    <div className="p-1 space-y-1.5 max-w-xs text-xs text-slate-800">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1">
                        <strong className="font-bold text-slate-900 text-sm leading-tight">{place.name}</strong>
                        <span
                          className={`rounded px-1.5 py-0.5 text-xs font-bold uppercase tracking-wider ${
                            isOrigin
                              ? 'bg-ink text-white'
                              : isDestination
                              ? 'bg-surface-peach border border-border text-brand-strong'
                              : isPitstop
                              ? 'bg-surface-sage text-ink'
                              : isStay
                              ? 'bg-surface-peach text-ink'
                              : 'bg-surface-peach text-brand-strong'
                          }`}
                        >
                          {place.type}
                        </span>
                      </div>

                      {place.description && <p className="text-slate-600 leading-relaxed">{place.description}</p>}

                      {scheduledEntry && (
                        <div className="rounded bg-slate-50 border border-slate-200 p-1.5 text-xs">
                          <span className="font-semibold text-slate-700">Scheduled Time: </span>
                          <strong>
                            {formatTimelineTime(scheduledEntry.startTime)} → {formatTimelineTime(scheduledEntry.endTime)}
                          </strong>
                        </div>
                      )}

                      {place.address && (
                        <p className="flex items-start gap-1 text-xs text-slate-500 leading-relaxed">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
                          <span>{place.address}</span>
                        </p>
                      )}

                      <div className="pt-1 flex flex-col gap-1.5">
                        {isPitstop && place.pitstopId && onTogglePitstop && (
                          <button
                            onClick={() => onTogglePitstop(place.pitstopId!)}
                            className={`w-full rounded-md px-2.5 py-1.5 font-bold text-xs transition-colors cursor-pointer ${
                              isSelectedPitstop
                                ? 'border border-border-strong bg-surface-peach text-ink hover:bg-surface-peach-strong'
                                : 'border border-border-strong bg-white text-ink hover:bg-surface-peach'
                            }`}
                          >
                            {isSelectedPitstop ? '✓ Included (Click to Remove)' : '+ Add Stop to Trip'}
                          </button>
                        )}

                        <a
                          href={place.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-brand-strong underline"
                        >
                          View OpenStreetMap Source ↗
                        </a>
                      </div>
                    </div>
                  </Popup>
                );

                if (pinStyle.shape === 'diamond') {
                  return (
                    <Marker
                      key={place.id}
                      position={[place.latitude, place.longitude]}
                      icon={ATTRACTION_DIAMOND_ICON}
                    >
                      {markerPopup}
                    </Marker>
                  );
                }

                return (
                  <CircleMarker
                    key={place.id}
                    center={[place.latitude, place.longitude]}
                    radius={pinStyle.radius}
                    pathOptions={{
                      color: pinStyle.color,
                      fillColor: pinStyle.fillColor,
                      fillOpacity: pinStyle.fillOpacity,
                      weight: pinStyle.weight,
                    }}
                  >
                    {isOrigin && (
                      <Tooltip permanent direction="top" offset={[0, -10]} className="at48-pin-label">
                        Start
                      </Tooltip>
                    )}
                    {isSelectedPitstop && (
                      <Tooltip direction="top" offset={[0, -9]} className="at48-pin-label">
                        {place.shortName}
                      </Tooltip>
                    )}
                    {markerPopup}
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
        </div>
      )}

      {/* Fallback View if Tile Error or List Mode */}
      {(viewMode === 'list' || tileError) && (
        <div className="space-y-2 rounded-xl border border-border bg-surface-peach p-3 text-xs">
          {tileError && (
            <div className="flex items-start gap-1.5 rounded-lg bg-verdict-tight-bg border border-verdict-tight-border p-2 text-verdict-tight mb-2">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Map tiles are currently unavailable offline. Showing verified coordinate stop list below:</span>
            </div>
          )}

          <div className="divide-y divide-border">
            {places.map(place => {
              const isPitstop = place.type === 'pitstop';
              const isSelected = isPitstop && place.pitstopId && selectedPitstops.includes(place.pitstopId);

              return (
                <div key={place.id} className="py-2.5 flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <strong className="text-sm font-bold text-ink">{place.name}</strong>
                      <span className="rounded bg-white border border-border px-1.5 py-0.2 text-xs uppercase font-bold text-muted">
                        {place.type}
                      </span>
                      {isSelected && (
                        <span className="rounded bg-surface-sage text-ink border border-border px-1.5 py-0.2 text-xs font-bold">
                          Selected Pitstop
                        </span>
                      )}
                    </div>
                    {place.address && <p className="text-xs text-muted leading-relaxed">{place.address}</p>}
                    <p className="text-xs text-muted">
                      Coordinates: {place.latitude.toFixed(4)}°N, {place.longitude.toFixed(4)}°E ·{' '}
                      <a
                        href={place.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand-strong underline"
                      >
                        OSM Source
                      </a>
                    </p>
                  </div>

                  {isPitstop && place.pitstopId && onTogglePitstop && (
                    <button
                      type="button"
                      onClick={() => onTogglePitstop(place.pitstopId!)}
                      className={`relative rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer after:content-[''] after:absolute after:left-1/2 after:top-1/2 after:-translate-x-1/2 after:-translate-y-1/2 after:min-h-[44px] after:min-w-[44px] after:w-full after:h-full ${
                        isSelected
                          ? 'border border-border-strong bg-surface-peach text-ink hover:bg-surface-peach-strong'
                          : 'bg-white border border-border-strong text-ink hover:bg-surface-cream'
                      }`}
                    >
                      {isSelected ? '✓ Remove' : '+ Add'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer Directions Link */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border text-xs">
        <span className="text-muted">
          {places.length} verified places mapped along the {destination.routeName} corridor.
        </span>

        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="relative font-bold text-brand-strong underline flex items-start gap-1 after:content-[''] after:absolute after:inset-x-0 after:top-1/2 after:-translate-y-1/2 after:min-h-[44px]"
        >
          <Map className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> Open Google Maps Directions ({waypoints.length} stops) ↗
        </a>
      </div>
    </Card>
  );
}
