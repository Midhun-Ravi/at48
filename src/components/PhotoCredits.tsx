import { ChevronDown } from 'lucide-react';
import { DESTINATION_IMAGES, PLACE_IMAGES, type ImageMeta } from '../data/images';

export const PHOTO_CREDITS_LICENSE_URLS: Record<string, string> = {
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC0 / Public Domain': 'https://creativecommons.org/publicdomain/zero/1.0/',
};

export interface PhotoCreditEntry {
  key: string;
  meta: ImageMeta;
  licenseUrl: string;
}

export function getPhotoCreditEntries(
  destinations: Record<string, ImageMeta> = DESTINATION_IMAGES,
  places: Record<string, ImageMeta> = PLACE_IMAGES
): PhotoCreditEntry[] {
  const combined: Array<[string, ImageMeta]> = [
    ...Object.entries(destinations).map(([k, m]): [string, ImageMeta] => [`dest:${k}`, m]),
    ...Object.entries(places).map(([k, m]): [string, ImageMeta] => [`place:${k}`, m]),
  ];

  return combined.map(([key, meta]) => {
    const licenseUrl = PHOTO_CREDITS_LICENSE_URLS[meta.license];
    if (!meta.license || !licenseUrl) {
      throw new Error(`Missing or unmapped license "${meta.license}" for image "${meta.id}"`);
    }
    if (!meta.author || !meta.sourceUrl) {
      throw new Error(`Missing author or sourceUrl for image "${meta.id}"`);
    }
    return { key, meta, licenseUrl };
  });
}

export default function PhotoCredits() {
  const entries = getPhotoCreditEntries();

  return (
    <details className="group rounded-xl bg-surface-peach p-3 text-xs leading-relaxed text-muted">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 font-semibold text-ink">
        <span>Photo credits</span>
        <ChevronDown
          className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
          strokeWidth={2}
          aria-hidden="true"
        />
      </summary>

      <div className="mt-2 space-y-2.5 border-t border-border pt-2.5">
        <p className="text-muted">
          Photos are from Wikimedia Commons under Creative Commons licences. Some are cropped or compressed.
        </p>

        <ul className="space-y-2 list-none">
          {entries.map(({ key, meta, licenseUrl }) => (
            <li
              key={key}
              className="rounded-lg border border-border bg-white px-3 py-2 text-ink"
            >
              <p className="leading-snug text-ink">
                {meta.caption} — {meta.author}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 leading-snug">
                <a
                  href={licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center font-semibold text-brand-strong underline hover:text-brand-strong-hover"
                >
                  {meta.license}
                </a>
                <span aria-hidden="true" className="text-muted">·</span>
                <a
                  href={meta.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center font-semibold text-brand-strong underline hover:text-brand-strong-hover"
                >
                  Wikimedia Commons ↗
                </a>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
