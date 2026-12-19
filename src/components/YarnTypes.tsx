import { useEffect, useState } from 'react';
import { ArrowUpRight, PackageOpen, Shapes } from 'lucide-react';
import { CrochetHookIcon } from './ArtisanIcons';
import { useProducts } from '../context/ProductContext';
import { fetchCollectionImages } from '../services/shopify';
import { handleSpaLinkClick, YARN_TYPES } from '../utils/routes';

export type YarnRoute = (typeof YARN_TYPES)[number];

export function CategoryPhoto({ route, photo }: { route: YarnRoute; photo?: string }) {
  const [broken, setBroken] = useState<string>();
  const src = photo && photo !== broken ? photo : route.image;
  if (src) {
    return <img className="aspect-[4/5] w-full object-contain bg-[#FFFFC5]" src={src}
      width="1024" height="1280" alt={route.label} loading="lazy" decoding="async" onError={() => setBroken(src)} />;
  }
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
    <section className="max-w-6xl mx-auto px-4 sm:px-8 pt-10 sm:pt-16 text-center" aria-labelledby="yarn-types-heading">
      <h1 id="yarn-types-heading" className="font-editorial font-bold text-[clamp(1.45rem,3.4vw,2.6rem)] leading-tight tracking-tight">
        SHOP BY YARN TYPE
      </h1>
      <nav aria-label="Yarn types" className="mt-6 sm:mt-9 flex flex-wrap justify-center gap-4 sm:gap-6">
        {YARN_TYPES.map(item => (
          <a key={item.slug} href={item.path} aria-label={item.label}
            onClick={onCategoryClick && (e => handleSpaLinkClick(e, () => onCategoryClick(item.category)))}
            className="group block w-[calc((100%-1rem)/2)] sm:w-[calc((100%-1.5rem)/2)] md:w-[calc((100%-4.5rem)/4)] overflow-hidden rounded-[20px] sm:rounded-[26px] bg-white border border-[#811B2B]/10 shadow-[0_4px_14px_rgba(100,22,35,0.055)] motion-safe:transition motion-safe:hover:-translate-y-1 motion-safe:active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-4">
            <CategoryPhoto route={item} photo={photos[item.slug]} />
            <span className="flex items-center justify-between gap-1 p-2.5 sm:p-4 font-ui text-[clamp(.8125rem,1.6vw,1.125rem)] font-bold">
              {item.label}
              <span className="size-6 lg:size-8 shrink-0 rounded-full grid place-items-center bg-[#FFF5CC] group-hover:bg-[#811B2B] group-hover:text-white transition-colors">
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </span>
            </span>
          </a>
        ))}
      </nav>
      {failed && <p className="mt-4 text-sm">Couldn’t load collection photos. <button className="underline" onClick={() => setRetry(n => n + 1)}>Retry</button></p>}
    </section>
  );
}
