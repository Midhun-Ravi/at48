import { getDestinationImage } from '../../data/images';

/**
 * Decorative Home-only photo strip (mobile) / 2x2 collage (desktop) of the four MVP destination heroes.
 * The hero files are 960 px wide, so tiles stay small (<= 160 CSS px wide on mobile, <= 240x160 on desktop)
 * to remain sharp at 2x. Purely decorative: alt="" and hidden from assistive tech.
 */
const HOME_COLLAGE_PHOTOS = [
  { id: 'mysuru', width: 960, height: 720 },
  { id: 'ooty', width: 960, height: 720 },
  { id: 'coorg-madikeri', width: 960, height: 640 },
  { id: 'nandi-hills', width: 960, height: 438 },
] as const;

export default function HomePhotoCollage() {
  return (
    <div
      data-home-collage
      aria-hidden="true"
      className="mx-auto grid w-full max-w-xl grid-cols-4 gap-2 lg:mx-0 lg:w-[400px] lg:max-w-none lg:grid-cols-2 lg:gap-3"
    >
      {HOME_COLLAGE_PHOTOS.map(photo => {
        const src = getDestinationImage(photo.id)?.src;
        if (!src) return null;
        return (
          <img
            key={photo.id}
            src={src}
            width={photo.width}
            height={photo.height}
            loading="lazy"
            decoding="async"
            alt=""
            className="block aspect-[4/3] h-auto w-full max-w-[160px] justify-self-center rounded-xl border border-border bg-surface-peach object-cover lg:aspect-[3/2] lg:max-w-[240px] lg:rounded-2xl"
          />
        );
      })}
    </div>
  );
}
