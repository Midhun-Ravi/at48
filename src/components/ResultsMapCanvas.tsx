import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import type { LatLngBoundsExpression } from 'leaflet';
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

import { CORRIDOR_POLYLINES } from '../data/corridorPolylines';
import { ROUTE_PLACES } from '../data/routePlaces';
import { MAP_COLORS } from '../styles/mapColors';

const DESTINATION_PLACE_IDS: Record<string, string> = {
  'nandi-hills': 'dest-nandi',
  mysuru: 'dest-mysuru',
  'coorg-madikeri': 'dest-coorg',
  ooty: 'dest-ooty',
};

export interface ResultsMapDestinationItem {
  id: string;
  name: string;
  distanceKm: number;
  isNotRecommended?: boolean;
}

interface ResultsMapCanvasProps {
  destinations: ReadonlyArray<ResultsMapDestinationItem>;
  selectedDestId: string;
  onSelectDestination: (destId: string) => void;
  onTileError: () => void;
}

function isCoarsePointerDevice(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(pointer: coarse)').matches;
}

function ResultsMapFitter({ bounds }: { bounds: LatLngBoundsExpression }) {
  const map = useMap();

  useEffect(() => {
    if (isCoarsePointerDevice()) {
      map.dragging.disable();
    } else {
      map.dragging.enable();
    }
    const container = map.getContainer();
    const clearMarkerStops = () => {
      for (const el of container.querySelectorAll('.leaflet-marker-icon, .leaflet-interactive')) {
        el.setAttribute('tabindex', '-1');
      }
    };
    clearMarkerStops();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const applyFit = () => {
      map.invalidateSize({ animate: false });
      map.fitBounds(bounds, {
        padding: [28, 28],
        maxZoom: 11,
        animate: !prefersReducedMotion,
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
  }, [map, bounds]);

  return null;
}

export default function ResultsMapCanvas({
  destinations,
  selectedDestId,
  onSelectDestination,
  onTileError,
}: ResultsMapCanvasProps) {
  const originPlace = useMemo(
    () => ROUTE_PLACES.find(p => p.id === 'origin-bengaluru'),
    []
  );

  const selectedBounds = useMemo<LatLngBoundsExpression>(() => {
    const entry = CORRIDOR_POLYLINES[selectedDestId];
    if (entry && entry.points.length > 0) {
      return L.latLngBounds(entry.points.map(([lat, lng]) => [lat, lng] as [number, number]));
    }
    return [
      [12.9756, 77.6066],
      [12.3052, 76.6552],
    ];
  }, [selectedDestId]);

  const unselectedCorridors = useMemo(
    () =>
      destinations
        .filter(d => d.id !== selectedDestId && Boolean(CORRIDOR_POLYLINES[d.id]))
        .map(d => ({
          id: d.id,
          positions: CORRIDOR_POLYLINES[d.id].points.map(([lat, lng]) => [lat, lng] as [number, number]),
        })),
    [destinations, selectedDestId]
  );

  const selectedCorridorPositions = useMemo(() => {
    const entry = CORRIDOR_POLYLINES[selectedDestId];
    if (!entry) return null;
    return entry.points.map(([lat, lng]) => [lat, lng] as [number, number]);
  }, [selectedDestId]);

  return (
    <MapContainer
      bounds={selectedBounds}
      zoomSnap={1}
      zoomDelta={1}
      scrollWheelZoom={false}
      dragging={!isCoarsePointerDevice()}
      touchZoom={true}
      keyboard={false}
      className="h-full w-full z-0 text-ink"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
        eventHandlers={{
          tileerror: onTileError,
        }}
      />

      <ResultsMapFitter bounds={selectedBounds} />

      {unselectedCorridors.map(corridor => (
        <Polyline
          key={corridor.id}
          positions={corridor.positions}
          interactive={false}
          pathOptions={{
            color: MAP_COLORS.defaultPin.color,
            weight: 2.5,
            opacity: 0.35,
            lineJoin: 'round',
          }}
        />
      ))}

      {selectedCorridorPositions && (
        <>
          <Polyline
            positions={selectedCorridorPositions}
            interactive={false}
            pathOptions={{
              color: MAP_COLORS.routeCasing,
              weight: 7,
              opacity: 0.9,
              lineJoin: 'round',
            }}
          />
          <Polyline
            positions={selectedCorridorPositions}
            interactive={false}
            pathOptions={{
              color: MAP_COLORS.routePolyline,
              weight: 4,
              opacity: 0.92,
              lineJoin: 'round',
            }}
          />
        </>
      )}

      {originPlace && (
        <CircleMarker
          center={[originPlace.latitude, originPlace.longitude]}
          radius={MAP_COLORS.origin.radius}
          interactive={false}
          pathOptions={{
            color: MAP_COLORS.origin.color,
            fillColor: MAP_COLORS.origin.fillColor,
            fillOpacity: MAP_COLORS.origin.fillOpacity,
            weight: MAP_COLORS.origin.weight,
          }}
        >
          <Tooltip permanent direction="top" offset={[0, -8]} className="at48-pin-label">
            Start
          </Tooltip>
        </CircleMarker>
      )}

      {destinations.map(dest => {
        const placeId = DESTINATION_PLACE_IDS[dest.id];
        const place = ROUTE_PLACES.find(p => p.id === placeId);
        if (!place) return null;
        const isSelected = dest.id === selectedDestId;
        const pinStyle = isSelected
          ? MAP_COLORS.destination
          : dest.isNotRecommended
          ? MAP_COLORS.notRecommendedUnselected
          : MAP_COLORS.pitstopUnselected;

        return (
          <CircleMarker
            key={dest.id}
            center={[place.latitude, place.longitude]}
            radius={isSelected ? 10 : 7}
            eventHandlers={{
              click: () => onSelectDestination(dest.id),
            }}
            pathOptions={{
              color: pinStyle.color,
              fillColor: pinStyle.fillColor,
              fillOpacity: isSelected
                ? 1
                : dest.isNotRecommended
                ? MAP_COLORS.notRecommendedUnselected.fillOpacity
                : 0.9,
              weight: pinStyle.weight,
            }}
          >
            <Tooltip
              key={isSelected ? 'selected' : 'hover'}
              permanent={isSelected}
              direction="top"
              offset={[0, isSelected ? -10 : -7]}
              className="at48-pin-label"
            >
              {dest.name}
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
