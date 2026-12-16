/**
 * Literal colour and shape values for Leaflet JS vector layers (`Polyline`, `CircleMarker`),
 * which do not evaluate CSS custom properties reliably across canvas/SVG renderers.
 *
 * Colour carries verdict meaning only in @48, so map pins avoid feasibility green/amber/red
 * and vary size, ring, and fill so every role stays distinct even without colour.
 *
 * Every hex value mirrors a `@theme` token in `src/index.css` and is enforced by
 * `src/tests/mapColorsSync.test.ts`.
 */
export interface MapPinStyle {
  shape: 'circle' | 'diamond';
  color: string;
  fillColor: string;
  radius: number;
  weight: number;
  fillOpacity: number;
}

export const MAP_COLORS = {
  routePolyline: '#111827', // --color-brand
  routeCasing: '#FFFFFF',   // --color-surface-card (thin white casing under #111827 line on OSM roads)
  origin: {
    shape: 'circle',
    color: '#0F172A',       // --color-ink (hollow ring)
    fillColor: '#FFFFFF',   // --color-surface-card
    radius: 8,
    weight: 3,
    fillOpacity: 0,
  },
  destination: {
    shape: 'circle',
    color: '#FFFFFF',       // --color-surface-card (white halo ring)
    fillColor: '#111827',   // --color-brand-strong (larger solid marker)
    radius: 12,
    weight: 3.5,
    fillOpacity: 1,
  },
  pitstopSelected: {
    shape: 'circle',
    color: '#FFFFFF',       // --color-surface-card (white halo ring)
    fillColor: '#334155',   // --color-sage-strong (slate accent dot)
    radius: 7,
    weight: 3,
    fillOpacity: 1,
  },
  pitstopUnselected: {
    shape: 'circle',
    color: '#556070',       // --color-muted (small hollow muted dot)
    fillColor: '#F6F7F9',   // --color-surface-cream
    radius: 5,
    weight: 2.5,
    fillOpacity: 0,
  },
  notRecommendedUnselected: {
    shape: 'circle',
    color: '#7C8594',       // --color-border-strong (lighter outline for unselected Not Recommended pin)
    fillColor: '#F6F7F9',   // --color-surface-cream
    radius: 7,
    weight: 1.5,
    fillOpacity: 0.7,
  },
  attraction: {
    shape: 'diamond',
    color: '#FFFFFF',       // --color-surface-card (white stroke separates diamond from OSM fills & circles)
    fillColor: '#111827',   // --color-brand
    radius: 8,
    weight: 2,
    fillOpacity: 0.95,
  },
  stay: {
    shape: 'circle',
    color: '#0F172A',       // --color-ink
    fillColor: '#EEF0F4',   // --color-surface-peach
    radius: 7,
    weight: 2,
    fillOpacity: 0.9,
  },
  defaultPin: {
    shape: 'circle',
    color: '#556070',       // --color-muted
    fillColor: '#F6F7F9',   // --color-surface-cream
    radius: 7,
    weight: 2,
    fillOpacity: 0,
  },
} as const satisfies { routePolyline: string; routeCasing: string } & Record<string, string | MapPinStyle>;
