import { useEffect, useMemo, useState } from 'react';
import { Map, MapPin, Route, TriangleAlert } from 'lucide-react';
import L from 'leaflet';
import type { LatLngBoundsExpression } from 'leaflet';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, Polyline, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

import type { Destination, FeasibilityResult, UserConstraints } from '../types';
import { getPlacesForDestination, type RoutePlace } from '../data/routePlaces';
import { formatTimelineTime } from '../utils/formatters';
import { buildGoogleMapsDirectionsLabel, buildTripGoogleMapsUrl, formatOsrmRouteSummary } from '../utils/tripMapRouting';
import { computeTripMapBoundsPadding } from '../utils/tripMapBounds';
import type { SheetSnap } from './trip/tripSheetGeometry';
import { MAP_COLORS, type MapPinStyle } from '../styles/mapColors';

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
  sheetSnap?: SheetSnap;
}

interface RouteState {
  status: 'idle' | 'loading' | 'success' | 'fallback';
  geometry: Array<[number, number]> | null;
  distanceKm: number | null;
  durationMinutes: number | null;
  error?: string;
}

/**
 * Bounds fitter & non-tabbable marker guard for Leaflet.
 */
function MapFitter({
  bounds,
  sheetSnap = 'half',
}: {
  bounds: LatLngBoundsExpression;
  sheetSnap?: SheetSnap;
}) {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    const clearMarkerStops = () => {
      for (const el of container.querySelectorAll('.leaflet-marker-icon, .leaflet-interactive')) {
        el.setAttribute('tabindex', '-1');
      }
    };
    clearMarkerStops();

    const applyFit = () => {
      map.invalidateSize({ animate: false });
      if (!bounds) return;
      const size = map.getSize();
      const isCompact = typeof window !== 'undefined' && window.innerWidth < 1024 && size.y > 200;
      const pad = computeTripMapBoundsPadding({
        isCompact,
        sheetSnap,
        stageHeightPx: size.y,
      });
      if (!pad.shouldFit) return;
      map.fitBounds(bounds, {
        paddingTopLeft: pad.paddingTopLeft,
        paddingBottomRight: pad.paddingBottomRight,
        maxZoom: 13,
        animate: false,
      });
    };

    applyFit();

    let lastW = container.clientWidth;
    let lastH = container.clientHeight;
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        if (container.clientWidth !== lastW || container.clientHeight !== lastH) {
          lastW = container.clientWidth;
          lastH = container.clientHeight;
          applyFit();
        }
      });
      ro.observe(container);
    }

    map.on('layeradd zoomend', clearMarkerStops);
    return () => {
      ro?.disconnect();
      map.off('layeradd zoomend', clearMarkerStops);
    };
  }, [map, bounds, sheetSnap]);
  return null;
}

export default function TripMap({
  destination,
  inputs,
  result,
  onTogglePitstop,
  sheetSnap = 'half',
}: TripMapProps) {
  const [tileError, setTileError] = useState(false);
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
    const pitstopCoords: Array<{ latitude: number; longitude: number }> = [];

    // Add selected pitstop coordinates as official waypoints
    for (const stopId of selectedPitstops) {
      const stopPlace = places.find(p => p.pitstopId === stopId);
      if (stopPlace) {
        pitstopCoords.push({ latitude: stopPlace.latitude, longitude: stopPlace.longitude });
      }
    }

    return buildTripGoogleMapsUrl(destination, pitstopCoords);
  }, [destination, selectedPitstops, places]);

  return (
    <div className="h-full flex flex-col lg:h-auto lg:rounded-2xl lg:border lg:border-border lg:bg-white lg:p-4 lg:shadow-xs lg:space-y-3 text-ink">
      {/* Desktop Header (hidden on mobile stage so half-page map fills cleanly without chrome) */}
      <div className="hidden lg:flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="type-title text-ink">Interactive Trip Route & Stops</h2>
            <span className="rounded-full bg-surface-peach border border-border px-2.5 py-0.5 type-label font-semibold text-ink">
              Verified Pins
            </span>
            {routeState.status === 'success' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-peach border border-border px-2.5 py-0.5 type-label font-semibold text-brand-strong">
                <Route className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" /> Road Geometry
              </span>
            )}
          </div>
          <p className="type-label text-muted">
            Geographically grounded markers for origin, destination, attractions, and highway stops.
          </p>
        </div>
      </div>

      {/* Desktop Road Geometry or Fallback Notification Badge */}
      {routeState.status === 'success' && routeState.distanceKm && (
        <div className="hidden lg:flex rounded-xl bg-surface-peach border border-border p-2.5 type-label text-ink items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <Route className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong className="font-semibold">Road Route via OSRM:</strong>{' '}
              {formatOsrmRouteSummary(routeState.distanceKm, result.outboundDriveMinutes)}
            </span>
          </div>
          <span className="type-label text-muted shrink-0">OpenStreetMap Road Graph</span>
        </div>
      )}

      {routeState.status === 'fallback' && (
        <div className="hidden lg:flex rounded-xl bg-surface-peach border border-border p-2.5 type-label text-muted items-start justify-between">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong className="font-semibold">Verified Waypoint Pins Active:</strong> Road routing service unavailable or offline; open Google Maps for step-by-step turn guidance.
            </span>
          </div>
        </div>
      )}

      {/* Map View */}
      {!tileError && (
        <div className="relative flex-1 min-h-0 w-full overflow-hidden lg:flex-none lg:rounded-xl lg:border lg:border-border bg-surface-peach">
          <div className="h-full lg:h-80 w-full">
            <MapContainer
              bounds={bounds}
              zoomSnap={0.25}
              zoomDelta={0.5}
              scrollWheelZoom={false}
              keyboard={false}
              className="h-full w-full z-0 text-ink"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={19}
                eventHandlers={{
                  tileerror: () => setTileError(true),
                }}
              />

              <MapFitter bounds={bounds} sheetSnap={sheetSnap} />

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
                        <strong className="font-semibold text-slate-900 type-body leading-tight">{place.name}</strong>
                        <span
                          className={`rounded px-1.5 py-0.5 type-label font-semibold uppercase tracking-wider ${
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
                            className={`w-full rounded-md px-2.5 py-1.5 font-semibold type-label transition-colors cursor-pointer ${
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
                      keyboard={false}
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

      {/* Offline Fallback List if map tiles fail */}
      {tileError && (
        <div className="space-y-2 rounded-xl border border-border bg-surface-peach p-3 text-xs overflow-y-auto">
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
                      <strong className="type-body font-semibold text-ink">{place.name}</strong>
                      <span className="rounded bg-white border border-border px-1.5 py-0.2 type-label uppercase font-semibold text-muted">
                        {place.type}
                      </span>
                      {isSelected && (
                        <span className="rounded bg-surface-sage text-ink border border-border px-1.5 py-0.2 type-label font-semibold">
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
                      className={`min-h-[44px] min-w-[44px] rounded-lg px-2.5 py-1 type-label font-semibold transition-colors cursor-pointer ${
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

      {/* Desktop Footer Directions Link */}
      <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border type-label">
        <span className="text-muted">
          {places.length} verified places mapped along the {destination.routeName} corridor.
        </span>

        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center font-semibold text-brand-strong underline gap-1"
        >
          <Map className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />{' '}
          {buildGoogleMapsDirectionsLabel(destination.id, waypoints.length, selectedPitstops.length)}
        </a>
      </div>
    </div>
  );
}
