import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const ROOT = path.resolve(__dirname, '..', '..');

describe('SVG favicon link & asset guard', () => {
  it('links /favicon.svg in index.html and ships public/favicon.svg', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(html).toMatch(/<link\s+rel="icon"\s+type="image\/svg\+xml"\s+href="\/favicon\.svg"\s*\/?>/);

    const svgPath = path.join(ROOT, 'public', 'favicon.svg');
    expect(fs.existsSync(svgPath)).toBe(true);
    const svg = fs.readFileSync(svgPath, 'utf8');
    expect(svg).toContain('#1C1F24');
    expect(svg).toContain('>48<');
  });
});
