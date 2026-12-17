import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DESTINATION_IMAGES, PLACE_IMAGES } from '../data/images';
import PhotoCredits, {
  PHOTO_CREDITS_LICENSE_URLS,
  getPhotoCreditEntries,
} from '../components/PhotoCredits';

describe('Help sheet Photo credits', () => {
  it('validates every destination and place image has author, mapped license, and Wikimedia sourceUrl', () => {
    const entries = getPhotoCreditEntries();
    const expectedCount =
      Object.keys(DESTINATION_IMAGES).length + Object.keys(PLACE_IMAGES).length;
    expect(entries).toHaveLength(expectedCount);

    for (const { meta, licenseUrl } of entries) {
      expect(meta.author.trim().length).toBeGreaterThan(0);
      expect(meta.license.trim().length).toBeGreaterThan(0);
      expect(PHOTO_CREDITS_LICENSE_URLS[meta.license]).toBe(licenseUrl);
      expect(meta.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });

  it('renders collapsed Photo credits summary, approved intro, licensed links, Wikimedia links, and 44px targets', () => {
    const html = renderToStaticMarkup(createElement(PhotoCredits));

    expect(html).toContain('<details');
    expect(html).not.toContain('<details open');
    expect(html).toContain('Photo credits');
    expect(html).toContain(
      'Photos are from Wikimedia Commons under Creative Commons licences. Some are cropped or compressed.'
    );

    const allImages = [
      ...Object.values(DESTINATION_IMAGES),
      ...Object.values(PLACE_IMAGES),
    ];

    const decodedHtml = html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

    for (const meta of allImages) {
      expect(decodedHtml).toContain(meta.caption);
      expect(decodedHtml).toContain(meta.author);
      expect(decodedHtml).toContain(meta.license);
      expect(html).toContain(`href="${PHOTO_CREDITS_LICENSE_URLS[meta.license]}"`);
      expect(html).toContain(`href="${meta.sourceUrl}"`);
    }

    expect(html).toContain('Wikimedia Commons ↗');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('min-h-[44px]');
  });
});
