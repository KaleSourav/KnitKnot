import { useEffect, useState } from 'react';
import { ArrowUpRight, PackageOpen, Shapes } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { CrochetHookIcon } from './ArtisanIcons';
import { useProducts } from '../context/ProductContext';
import { fetchCollectionImages } from '../services/shopify';
import { handleSpaLinkClick, YARN_TYPES } from '../utils/routes';
import './YarnTypes.css';

export type YarnRoute = (typeof YARN_TYPES)[number];

export function CategoryPhoto({ route, photo, compact }: { route: YarnRoute; photo?: string; compact?: boolean }) {
  const [broken, setBroken] = useState<string>();
  const src = photo && photo !== broken ? photo : route.image;
  if (src) {
    return <img className="aspect-[4/5] w-full object-contain bg-[#FFFFC5]" src={src}
      width="1024" height="1280" alt={route.label} loading="lazy" decoding="async" onError={() => setBroken(src)} />;
  }
  if (compact) return <CraftPatch slug={route.slug} />;
  const Icon = route.slug === 'hooks' ? CrochetHookIcon : route.slug === 'yarn-kits' ? PackageOpen : Shapes;
  const tint = route.slug === 'hooks' ? 'bg-[#D9EEF5]' : route.slug === 'yarn-kits' ? 'bg-[#F8D9D8]' : 'bg-[#FFF5CC]';
  return (
    <div aria-hidden="true" className={`relative aspect-[4/5] grid place-items-center ${tint}`}>
      <div className="absolute inset-[6%] rounded-2xl border border-dashed border-[#811B2B]/20" />
      <div className="rounded-full bg-[#FFFEF8]/70 w-1/2 aspect-square grid place-items-center">
        <Icon className="w-1/2 h-1/2 text-[#811B2B]/80" strokeWidth={1.35} />
      </div>
    </div>
  );
}

function YarnHeading() {
  const reduced = useReducedMotion();
  return (
    <div className="yarn-types-title">
      <svg aria-hidden="true" viewBox="0 0 166 72" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <path d="M55 51c26 25 66 7 60-15-4-16-23-7-16 4s35-19 61-4" />
        <g transform="rotate(-18 38 37)">
          <circle cx="38" cy="37" r="28" fill="#ffadbc" />
          <path d="M24 13Q51 20 57 57M14 22Q36 22 49 62M19 17Q45 23 53 60M10 35Q33 33 40 65M11 28Q34 28 45 64M12 47Q18 42 24 39M17 55Q22 48 30 44M24 61l10-11M32 64l5-7M37 10Q54 15 62 51M49 12l-3 3M56 16l-5 4M61 21l-6 4M64 27l-6 4M66 34l-6 3" />
        </g>
        <path d="M81 8v14m-7-7h14M5 56v8m-4-4h8" stroke="#d58b28" />
      </svg>
      <h1 id="yarn-types-heading">SHOP BY <span>YARN TYPE</span></h1>
      <svg aria-hidden="true" viewBox="0 0 166 72" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <motion.path initial={reduced ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }}
          transition={{ duration: reduced ? 0 : 1.3, ease: 'easeOut' }} viewport={{ once: true, amount: 0.6 }}
          d="M4 39c22-24 44 14 64 3 12-7 1-20-6-10-9 15 34 36 59 17C163 17 122 0 111 25 98-2 69 23 94 44c20 16 44 14 68-1" />
        <path d="M40 8v13m-6.5-6.5h13M143 25h12m-6-6v12" stroke="#d58b28" />
      </svg>
    </div>
  );
}

// Small hand-drawn patches stand in until these collections have Shopify photos.
function CraftPatch({ slug }: { slug: string }) {
  return (
    <svg className="yarn-patch" viewBox="0 0 96 96" aria-hidden="true" fill="none"
      stroke="#752138" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="48" cy="48" r="45" fill="#fffaf0" stroke="none" />
      {slug === 'hooks' ? (
        <g transform="rotate(33 48 48)">
          <path fill="#ffce68" d="M35 49V21q0-10 8-10c6 0 6 8 2 8h-4v30Z" />
          <rect x="32" y="35" width="12" height="49" rx="6" fill="#ff95ac" />
          <path fill="#ffce68" d="M54 48V18q0-9 7-9c7 0 7 8 2 8h-3v31Z" />
          <rect x="51" y="32" width="12" height="48" rx="6" fill="#87d2c7" />
          <path d="M36 43v17m19-20v17" stroke="#fffaf0" />
        </g>
      ) : slug === 'yarn-kits' ? (
        <>
          <path d="m55 42 15-26m-6 28 16-20" strokeWidth="4" />
          <circle cx="39" cy="39" r="19" fill="#f7a0b8" />
          <path d="M22 33q18 0 25 19M26 26q21 1 27 21M40 21q15 7 17 21M23 49l9-13" />
          <circle cx="59" cy="46" r="15" fill="#95d5c2" />
          <path d="M47 48q4-12 17-15m-9 18q3-10 16-13" />
          <path fill="#ffce68" d="M17 44h62l-6 27q-1 6-7 6H30q-6 0-7-6Z" />
          <path d="M20 53h56M22 62h52M34 54l2 16m24 0 2-16M48 53v18" />
        </>
      ) : (
        <>
          <circle cx="36" cy="38" r="22" fill="#ffb4bb" />
          <circle cx="36" cy="38" r="16" />
          <path d="m31 33 10 10m0-10L31 43" strokeWidth="4" />
          <path fill="#9adac7" d="M55 43c-5-17 20-17 16 0 17-6 21 16 5 17 12 14-9 25-14 10-7 17-26 3-14-10-18-3-10-25 7-17Z" />
          <circle cx="62" cy="55" r="7" fill="#ffce68" />
        </>
      )}
      <path stroke="#cf8126" d="M19 64v10m-5-5h10M74 21v8m-4-4h8" />
    </svg>
  );
}

export function YarnTypes({ onCategoryClick }: { onCategoryClick?: (category: string) => void }) {
  const { lastSynced } = useProducts();
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    fetchCollectionImages(YARN_TYPES.map(item => item.slug)).then(images => {
      if (active) { setPhotos(images); setFailed(false); }
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [lastSynced, retry]);
  return (
    <section className="yarn-types" aria-labelledby="yarn-types-heading">
      <YarnHeading />
      <nav aria-label="Yarn types" className="yarn-types-grid">
        {YARN_TYPES.map(item => (
          <a key={item.slug} href={item.path} aria-label={item.label} data-type={item.slug}
            onClick={onCategoryClick && (e => handleSpaLinkClick(e, () => onCategoryClick(item.category)))}
            className={`yarn-swatch ${item.image ? 'yarn-sample' : 'yarn-accessory'}`}>
            <div className="yarn-swatch-art">
              <CategoryPhoto route={item} photo={photos[item.slug]} compact />
            </div>
            <span className="yarn-swatch-label">{item.label}</span>
            <span className="yarn-swatch-arrow" aria-hidden="true">
              <ArrowUpRight strokeWidth={2.4} />
            </span>
          </a>
        ))}
      </nav>
      {failed && <p className="mt-4 text-sm text-center">Couldn’t load collection photos. <button className="underline" onClick={() => setRetry(n => n + 1)}>Retry</button></p>}
    </section>
  );
}
