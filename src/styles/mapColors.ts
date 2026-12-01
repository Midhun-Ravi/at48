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
  color: string;
  fillColor: string;
  radius: number;
  weight: number;
  fillOpacity: number;
}

export const MAP_COLORS = {
  routePolyline: '#C65B32', // --color-brand
  origin: {
    color: '#344F48',       // --color-ink (solid ink dot)
    fillColor: '#344F48',   // --color-ink
    radius: 9,
    weight: 2,
    fillOpacity: 1,
  },
  destination: {
    color: '#FFFFFF',       // --color-surface-card (white halo ring)
    fillColor: '#B04D27',   // --color-brand-strong (larger brand-strong dot)
    radius: 13,
    weight: 3.5,
    fillOpacity: 1,
  },
  pitstopSelected: {
    color: '#FFFFFF',       // --color-surface-card (white halo ring)
    fillColor: '#5F7B6B',   // --color-sage-strong (sage-strong dot)
    radius: 10,
    weight: 3,
    fillOpacity: 1,
  },
  pitstopUnselected: {
    color: '#5E6F6A',       // --color-muted (small hollow muted dot)
    fillColor: '#FFF7F0',   // --color-surface-cream
    radius: 6,
    weight: 2.5,
    fillOpacity: 0,
  },
  attraction: {
    color: '#8D3817',       // --color-brand-depth
    fillColor: '#C65B32',   // --color-brand
    radius: 8,
    weight: 2,
    fillOpacity: 0.9,
  },
  stay: {
    color: '#344F48',       // --color-ink
    fillColor: '#FAF2EB',   // --color-surface-peach
    radius: 7,
    weight: 2,
    fillOpacity: 0.9,
  },
  defaultPin: {
    color: '#5E6F6A',       // --color-muted
    fillColor: '#FFF7F0',   // --color-surface-cream
    radius: 7,
    weight: 2,
    fillOpacity: 0,
  },
} as const satisfies { routePolyline: string } & Record<string, string | MapPinStyle>;
