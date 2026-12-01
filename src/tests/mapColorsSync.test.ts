import { describe, expect, it } from 'vitest';
import { MAP_COLORS } from '../styles/mapColors';
import { resolveThemeToken } from './helpers/themeTokens';

describe('Map Colour Tokens Sync Gate', () => {
  it('keeps Leaflet MAP_COLORS literals aligned with @theme tokens in src/index.css', () => {
    expect(MAP_COLORS.routePolyline).toBe(resolveThemeToken('--color-brand'));

    expect(MAP_COLORS.origin.color).toBe(resolveThemeToken('--color-ink'));
    expect(MAP_COLORS.origin.fillColor).toBe(resolveThemeToken('--color-ink'));

    expect(MAP_COLORS.destination.color).toBe(resolveThemeToken('--color-surface-card'));
    expect(MAP_COLORS.destination.fillColor).toBe(resolveThemeToken('--color-brand-strong'));

    expect(MAP_COLORS.pitstopSelected.color).toBe(resolveThemeToken('--color-surface-card'));
    expect(MAP_COLORS.pitstopSelected.fillColor).toBe(resolveThemeToken('--color-sage-strong'));

    expect(MAP_COLORS.pitstopUnselected.color).toBe(resolveThemeToken('--color-muted'));
    expect(MAP_COLORS.pitstopUnselected.fillColor).toBe(resolveThemeToken('--color-surface-cream'));

    expect(MAP_COLORS.attraction.color).toBe(resolveThemeToken('--color-brand-depth'));
    expect(MAP_COLORS.attraction.fillColor).toBe(resolveThemeToken('--color-brand'));

    expect(MAP_COLORS.stay.color).toBe(resolveThemeToken('--color-ink'));
    expect(MAP_COLORS.stay.fillColor).toBe(resolveThemeToken('--color-surface-peach'));

    expect(MAP_COLORS.defaultPin.color).toBe(resolveThemeToken('--color-muted'));
    expect(MAP_COLORS.defaultPin.fillColor).toBe(resolveThemeToken('--color-surface-cream'));
  });

  it('maintains distinct sizes and hollow/solid shapes so pins stay distinguishable without colour', () => {
    expect(MAP_COLORS.destination.radius).toBeGreaterThan(MAP_COLORS.pitstopSelected.radius);
    expect(MAP_COLORS.pitstopSelected.radius).toBeGreaterThan(MAP_COLORS.pitstopUnselected.radius);
    expect(MAP_COLORS.pitstopUnselected.fillOpacity).toBe(0);
    expect(MAP_COLORS.origin.fillOpacity).toBe(1);
  });
});
