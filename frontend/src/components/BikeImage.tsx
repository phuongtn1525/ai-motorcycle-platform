import { useState } from 'react';
import { fullName } from '@/lib/motoData';
import { tr } from '@/lib/i18n';

// One image per model (column image_url, sql/10): by URL from the brand's or official dealer's
// own site, or, for an image chosen by hand, a copy served from /bike-images/ (the source stays in
// image_source_url). A model without one gets a neutral placeholder with the brand name, never
// another bike's picture. The frame has a fixed ratio so a slow image never moves
// the layout; the image is fitted inside it (cut-outs and scene photos both stay whole).
//
// List views (thumb, card) load a 480 px WebP copy from /bike-thumbs/ (scripts/pipeline/make_thumbnails.py):
// the originals are up to 1.7 MB each and made the catalogue load ~49 MB. The bike page (hero)
// loads the original. If a copy is missing the original is tried, then the placeholder.

const FRAMES = {
  thumb: 'w-16 h-10',          // catalogue rows
  card: 'w-full aspect-[16/10]', // comparison headers
  hero: 'w-full aspect-[16/10]', // bike page
};

export default function BikeImage({ bike, size = 'card', className = '' }) {
  const sources = !bike.image_url
    ? []
    : size === 'hero'
      ? [bike.image_url]
      : [`/bike-thumbs/${encodeURIComponent(bike.model_key)}.webp`, bike.image_url];
  const [attempt, setAttempt] = useState(0);
  const frame = `${FRAMES[size] ?? FRAMES.card} ${className} relative overflow-hidden rounded-sm border border-surface-border`;
  const name = fullName(bike.brand_label, bike.model_name);

  if (attempt >= sources.length) {
    return (
      <div className={`${frame} bg-surface flex items-center justify-center`} role="img" aria-label={tr(`No image of the ${name}`, `Chưa có ảnh ${name}`)}>
        {size === 'thumb' ? (
          <span className="text-[10px] leading-tight text-on-surface-variant text-center px-1 truncate">{bike.brand_label}</span>
        ) : (
          <span className="text-center px-4">
            <span className="block font-serif text-lg text-on-surface-variant">{bike.brand_label}</span>
            <span className="block label mt-1">{tr('No official image', 'Chưa có ảnh chính hãng')}</span>
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`${frame} bg-white`}>
      <img
        src={sources[attempt]}
        alt={name}
        loading={size === 'hero' ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setAttempt((a) => a + 1)}
        className="absolute inset-0 w-full h-full object-contain"
      />
    </div>
  );
}

/** "honda.com.vn" from an image's source page, for the caption under the bike page image */
export function sourceHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}
