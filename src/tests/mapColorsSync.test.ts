import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAP_COLORS } from '../styles/mapColors';
import { resolveThemeToken } from './helpers/themeTokens';

describe('Map Colour Tokens Sync Gate', () => {
  it('keeps Leaflet MAP_COLORS literals aligned with @theme tokens in src/index.css', () => {
    expect(MAP_COLORS.routePolyline).toBe(resolveThemeToken('--color-brand'));
    expect(MAP_COLORS.routeCasing).toBe(resolveThemeToken('--color-surface-card'));

    expect(MAP_COLORS.origin.color).toBe(resolveThemeToken('--color-ink'));
    expect(MAP_COLORS.origin.fillColor).toBe(resolveThemeToken('--color-surface-card'));

    expect(MAP_COLORS.destination.color).toBe(resolveThemeToken('--color-surface-card'));
    expect(MAP_COLORS.destination.fillColor).toBe(resolveThemeToken('--color-brand-strong'));

    expect(MAP_COLORS.pitstopSelected.color).toBe(resolveThemeToken('--color-surface-card'));
    expect(MAP_COLORS.pitstopSelected.fillColor).toBe(resolveThemeToken('--color-sage-strong'));

    expect(MAP_COLORS.pitstopUnselected.color).toBe(resolveThemeToken('--color-muted'));
    expect(MAP_COLORS.pitstopUnselected.fillColor).toBe(resolveThemeToken('--color-surface-cream'));

    expect(MAP_COLORS.attraction.color).toBe(resolveThemeToken('--color-surface-card'));
    expect(MAP_COLORS.attraction.fillColor).toBe(resolveThemeToken('--color-brand'));

    expect(MAP_COLORS.stay.color).toBe(resolveThemeToken('--color-ink'));
    expect(MAP_COLORS.stay.fillColor).toBe(resolveThemeToken('--color-surface-peach'));

    expect(MAP_COLORS.defaultPin.color).toBe(resolveThemeToken('--color-muted'));
    expect(MAP_COLORS.defaultPin.fillColor).toBe(resolveThemeToken('--color-surface-cream'));
  });

  it('maintains distinct shapes/glyphs, sizes, white route casing, and origin-only permanent Start label when attraction & pitstop pins co-exist', () => {
    expect(MAP_COLORS.attraction.shape).toBe('diamond');
    expect(MAP_COLORS.pitstopSelected.shape).toBe('circle');
    expect(MAP_COLORS.pitstopUnselected.shape).toBe('circle');
    expect(MAP_COLORS.origin.shape).toBe('circle');
    expect(MAP_COLORS.destination.shape).toBe('circle');
    expect(MAP_COLORS.attraction.shape).not.toBe(MAP_COLORS.pitstopSelected.shape);
    expect(MAP_COLORS.attraction.shape).not.toBe(MAP_COLORS.destination.shape);

    expect(MAP_COLORS.destination.radius).toBe(12);
    expect(MAP_COLORS.origin.radius).toBe(8);
    expect(MAP_COLORS.pitstopSelected.radius).toBe(7);
    expect(MAP_COLORS.pitstopUnselected.radius).toBe(5);
    expect(MAP_COLORS.destination.radius).toBeGreaterThan(MAP_COLORS.origin.radius);
    expect(MAP_COLORS.origin.radius).toBeGreaterThan(MAP_COLORS.pitstopSelected.radius);
    expect(MAP_COLORS.pitstopSelected.radius).toBeGreaterThan(MAP_COLORS.pitstopUnselected.radius);

    expect(MAP_COLORS.origin.fillOpacity).toBe(0);
    expect(MAP_COLORS.origin.weight).toBeGreaterThanOrEqual(3);
    expect(MAP_COLORS.pitstopUnselected.fillOpacity).toBe(0);
    expect(MAP_COLORS.pitstopSelected.fillOpacity).toBe(1);
    expect(MAP_COLORS.destination.fillOpacity).toBe(1);
    expect(MAP_COLORS.destination.color).toBe('#FFFFFF');
    expect(MAP_COLORS.attraction.fillOpacity).toBeGreaterThan(0);

    const tripMapSrc = fs.readFileSync(path.resolve(__dirname, '../components/TripMap.tsx'), 'utf8');
    expect(tripMapSrc).toMatch(/MAP_COLORS\.routeCasing[\s\S]*MAP_COLORS\.routePolyline/);
    expect(tripMapSrc).toMatch(/ATTRACTION_DIAMOND_ICON\s*=\s*L\.divIcon\([\s\S]*?<polygon/);
    expect(tripMapSrc).toMatch(/pinStyle\.shape === 'diamond'[\s\S]*?<Marker[\s\S]*?ATTRACTION_DIAMOND_ICON/);
    expect(tripMapSrc).toMatch(/isOrigin[\s\S]*?<Tooltip\s+permanent[\s\S]*?>\s*Start\s*<\/Tooltip>/);
    expect(tripMapSrc).toMatch(/isSelectedPitstop[\s\S]*?<Tooltip\b(?![^>]*\bpermanent\b)[^>]*>\s*\{place\.shortName\}\s*<\/Tooltip>/);
  });
});
