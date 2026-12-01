/**
 * Literal colour values for Leaflet JS vector layers (`Polyline`, `CircleMarker`),
 * which do not evaluate CSS custom properties reliably across canvas/SVG renderers.
 *
 * Every value here mirrors a source-of-truth `@theme` token in `src/index.css`
 * and is enforced by `src/tests/mapColorsSync.test.ts`.
 */
export const MAP_COLORS = {
  routePolyline: '#C65B32', // --color-brand
  origin: {
    color: '#166534',       // --color-verdict-comfortable
    fillColor: '#0E8A50',   // --color-status-success-bright
  },
  destination: {
    color: '#B04D27',       // --color-brand-strong
    fillColor: '#344F48',   // --color-ink
  },
  pitstopSelected: {
    color: '#823A03',       // --color-status-warning-depth
    fillColor: '#D97706',   // --color-status-warning
  },
  pitstopUnselected: {
    color: '#5E6F6A',       // --color-muted
    fillColor: '#FAF2EB',   // --color-surface-peach
  },
  attraction: {
    color: '#8D3817',       // --color-brand-depth
    fillColor: '#C65B32',   // --color-brand
  },
  stay: {
    color: '#394C41',       // --color-sage-depth
    fillColor: '#5F7B6B',   // --color-sage-strong
  },
  defaultPin: {
    color: '#5E6F6A',       // --color-muted
    fillColor: '#FAF2EB',   // --color-surface-peach
  },
} as const;
