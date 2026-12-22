import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { transformShopifyNode, useProducts } from '../context/ProductContext';
import { useCart } from '../context/CartContext';
import type { ShopProduct } from '../data/allProductsData';
import { compareProductsNewestFirst } from '../data/categories';
import { fetchStorefrontCollectionByHandle } from '../services/shopify';
import { ProductCard } from './ProductCard';

import { CategoryPhoto, YarnTypes, type YarnRoute } from './YarnTypes';
import { buildRouteUrl, handleSpaLinkClick, yarnRoute } from '../utils/routes';
import { isKnotsnclubHost } from '../utils/storefrontHost';

function YarnThread() {
  const reduced = useReducedMotion();
  return (
    <svg aria-hidden="true" viewBox="0 0 174 54" className="mx-auto h-12 w-auto text-[#811B2B]"
      fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <motion.path
        initial={reduced ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: reduced ? 0 : 1.65, ease: 'easeInOut' }}
        d="M44 40C57 53 62 29 80 39C97 49 121 27 113 17C106 9 97 17 96 23C94 15 82 10 78 19C72 32 106 50 127 38Q140 30 151 36T171 34"
      />
      <g transform="rotate(-15 31 27)">
        <circle cx="31" cy="27" r="21" fill="#F8D9D8" />
        <path d="M14 15Q35 16 45 42M11 21Q29 21 39 46M10 27Q26 28 33 48M17 43Q19 36 24 32M13 38L18 29M21 9Q37 12 43 21M29 6Q40 8 47 15M34 24Q41 17 50 18M38 30Q44 25 52 25M42 36Q46 33 51 32" />
      </g>
      <path stroke="#C78935" d="M58 6v9m-4-5h8m-58 29v6m-3-3h6" />
    </svg>
  );
}

interface YarnCollectionProps {
  route?: YarnRoute;
  isKnotsnclub?: boolean;
  onCategoryClick?: (category: string) => void;
  onProductClick: (id: string) => void;
}

export function YarnCollection({
  route = yarnRoute('yarn')!,
  isKnotsnclub = isKnotsnclubHost(),
  onCategoryClick,
  onProductClick,
}: YarnCollectionProps) {
  const main = route.slug === 'yarn';
  const [photo, setPhoto] = useState<string>();
  const [description, setDescription] = useState('');
  const { lastSynced } = useProducts();
  const { addToShopifyCart } = useCart();
  const [yarns, setYarns] = useState<ShopProduct[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const rail = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  // Follow the existing catalog sync instead of starting a second polling loop.
  // Only the explicit Shopify collection can supply cards here.
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    fetchStorefrontCollectionByHandle(route.slug).then(collection => {
      if (cancelled) return;
      setPhoto(collection?.image?.url);
      setDescription(collection?.description ?? '');
      const existing = new Map<string, ShopProduct>();
      const items = (collection?.nodes ?? [])
        // Shopify collection membership controls visibility. Stock controls purchasing.
        .map(node => transformShopifyNode(node, existing, route.slug))
        .sort(compareProductsNewestFirst);
      setYarns(items);
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, [route.slug, lastSynced, retry]);

  useEffect(() => {
    const list = rail.current;
    if (!list) return;
    const update = () => {
      const left = list.scrollLeft > 1;
      const right = list.scrollLeft + list.clientWidth < list.scrollWidth - 1;
      setEdges(prev => prev.left === left && prev.right === right ? prev : { left, right });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', update);
    };
  }, [yarns]);

  function scroll(direction: number) {
    const list = rail.current;
    if (!list || list.children.length < 2) return;
    const step = list.children[1].getBoundingClientRect().left - list.children[0].getBoundingClientRect().left;
    list.scrollBy({ left: direction * step });
  }

  return (
    <div className="bg-[#FFFEF8] pt-4 text-[#811B2B]">
      {main && <>
      <picture>
        <source media="(max-width: 767px)" srcSet="/banners/yarn-banner-mobile.png" width="1024" height="1280" />
        <img src="/banners/yarn-banner-desktop.png" width="1774" height="887" fetchPriority="high"
          className="block w-full h-auto"
          alt="Had a bad day? Get more yarn! A pile of colourful yarn in warm sunlight." />
      </picture>
      <YarnTypes onCategoryClick={onCategoryClick} />
      </>}
      <section aria-labelledby="yarn-heading" className="mx-auto max-w-7xl px-5 sm:px-8 pt-10 sm:pt-14 pb-12 sm:pb-16 text-center">
        {!main ? (
          <>
            <a href={isKnotsnclub ? '/' : buildRouteUrl('shop', 'Yarn')}
              onClick={onCategoryClick && (e => handleSpaLinkClick(e, () => onCategoryClick('Yarn')))}
              className="flex items-center gap-2 w-fit font-ui font-bold text-sm rounded-full bg-[#FFF5CC] px-4 py-3 hover:bg-[#F8D9D8] transition-colors">
              <ArrowLeft size={16} aria-hidden="true" /> Back to Yarn
            </a>
            <div className="mt-4 mx-auto w-36 sm:w-44 rounded-2xl overflow-hidden border border-[#811B2B]/10">
              <CategoryPhoto route={route} photo={photo} />
            </div>
            <h1 id="yarn-heading" className="mt-5 font-editorial font-bold text-3xl sm:text-5xl">{route.label}</h1>
            {description && <p className="mt-3 mx-auto max-w-2xl font-ui text-[#641623]/80">{description}</p>}
          </>
        ) : (
        <div className="relative border-t border-[#811B2B]/10 pt-9 sm:pt-12">
          {isKnotsnclub && (
            <p className="font-label text-[11px] font-semibold uppercase tracking-[0.14em] text-[#811B2B]/75 mb-1.5">
              Knotsnclub — Yarn by Knotsnco
            </p>
          )}
          <h2 id="yarn-heading" className="font-editorial text-[clamp(1.45rem,3.4vw,2.6rem)] font-bold tracking-tight leading-tight">
            EXPLORE YARNS
          </h2>
          <p className="mt-2 font-ui text-sm sm:text-base text-[#641623]/80">Find the perfect yarn for your next little creation.</p>
          {(edges.left || edges.right) && (
            <div className="hidden md:flex absolute bottom-0 right-0 gap-2">
              {([-1, 1] as const).map(direction => {
                const Icon = direction === -1 ? ChevronLeft : ChevronRight;
                return (
                  <button key={direction} type="button" aria-controls="yarn-rail"
                    aria-label={direction === -1 ? 'Previous yarns' : 'Next yarns'}
                    disabled={direction === -1 ? !edges.left : !edges.right}
                    onClick={() => scroll(direction)}
                    className="rounded-full size-11 border border-[#811B2B]/20 bg-[#FFF5CC] grid place-items-center enabled:hover:bg-[#F8D9D8] enabled:cursor-pointer transition-colors disabled:opacity-40">
                    <Icon size={21} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
        )}
        <ul ref={rail} id="yarn-rail" aria-label={main ? 'Available yarns' : route.label}
          className={main ? "flex gap-5 snap-x snap-mandatory scroll-px-1 motion-safe:scroll-smooth overflow-x-auto no-scrollbar text-left not-empty:pt-8 not-empty:pb-6 px-1"
            : "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 not-empty:mt-9 text-left"}>
          {yarns?.map(product => (
            <li key={product.id} className={main ? "w-[76%] max-w-[305px] sm:w-[calc((100%-1.25rem)/2)] md:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-3.75rem)/4)] shrink-0 snap-start" : "min-w-0"}>
              <ProductCard product={product} className="h-full" inHorizontalRail={main} showQuantity onProductClick={onProductClick}
                onAddToCart={async (item, quantity) => {
                  if (!item.variantId) throw new Error('This yarn is unavailable.');
                  await addToShopifyCart(item.variantId, quantity ?? 1);
                }} />
            </li>
          ))}
        </ul>
        <div role="status" className="font-ui">
          {failed ? (
            <p className="mt-8">Couldn’t refresh the yarns. <button type="button" className="underline cursor-pointer" onClick={() => setRetry(n => n + 1)}>Try again</button></p>
          ) : !yarns ? (
            <p className="mt-8 h-20">Loading yarns…</p>
          ) : !yarns.length && (
            <div className="mt-7 sm:mt-9">
              <YarnThread />
              <p className="font-handwritten mt-2 text-2xl sm:text-3xl font-semibold">{main ? 'Your next favourite yarn is coming soon!' : 'New arrivals coming soon!'}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
