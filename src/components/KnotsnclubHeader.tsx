import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { YarnBallIcon } from './ArtisanIcons';
import { buildMainStoreUrl } from '../utils/storefrontHost';
import { handleSpaLinkClick, YARN_TYPES, type PageId } from '../utils/routes';

interface KnotsnclubHeaderProps {
  currentPage: PageId;
  activeCategory: string;
  cartCount: number;
  onNavigate: (page: PageId, category?: string) => void;
  onSearchClick: () => void;
  onCartClick: () => void;
}

export const KnotsnclubHeader: React.FC<KnotsnclubHeaderProps> = ({
  currentPage,
  activeCategory,
  cartCount,
  onNavigate,
  onSearchClick,
  onCartClick,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const headerHeightRef = useRef<number>(132);

  useEffect(() => {
    const syncScroll = () => {
      const y = window.scrollY;
      setIsScrolled((prev) => {
        if (!prev && y > 130) {
          if (headerRef.current) headerHeightRef.current = headerRef.current.offsetHeight;
          return true;
        }
        if (prev && y < 65) return false;
        return prev;
      });
    };
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const activeSlug = activeCategory.trim().toLowerCase();
  const isHomeActive =
    currentPage === 'shop' && (activeSlug === 'yarn' || activeSlug === 'all' || !activeSlug);

  const navItems = [
    { label: 'Home', href: '/', category: 'Yarn', active: isHomeActive },
    ...YARN_TYPES.map((type) => ({
      label: type.label,
      href: type.path,
      category: type.category,
      active:
        currentPage === 'shop' &&
        (activeSlug === type.slug || activeSlug === type.category.toLowerCase()),
    })),
  ];

  const renderPills = (compact: boolean) => {
    const pad = compact
      ? 'px-2.5 py-0.5 md:px-3 md:py-1 text-[11px] md:text-xs'
      : 'px-2.5 sm:px-3.5 py-1 text-xs sm:text-sm';

    return (
      <>
        {navItems.map((item) => (
          <a
            key={item.href}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            onClick={(e) => handleSpaLinkClick(e, () => onNavigate('shop', item.category))}
            className={`inline-flex items-center gap-1 ${pad} rounded-full font-ui font-semibold tracking-wide transition-all duration-200 cursor-pointer whitespace-nowrap select-none ${
              item.active
                ? 'bg-[#811B2B] text-[#FFF5CC] shadow-xs'
                : 'text-[#641623] hover:bg-[#FFF5CC] hover:text-[#811B2B]'
            }`}
          >
            {item.label === 'Home' && <YarnBallIcon className="w-3.5 h-3.5 shrink-0" />}
            <span>{item.label}</span>
          </a>
        ))}
      </>
    );
  };

  return (
    <div style={isScrolled ? { minHeight: `${headerHeightRef.current}px` } : undefined}>
      <header
        ref={headerRef}
        data-testid="knotsnclub-header"
        data-scrolled={isScrolled ? 'true' : 'false'}
        className={
          isScrolled
            ? 'fixed top-0 inset-x-0 z-30 w-full knots-header-stripes border-b border-[#641623]/15 shadow-[0_6px_18px_rgba(100,22,35,0.12)] animate-scrolledHeader'
            : 'relative z-30 w-full knots-header-stripes border-b border-[#E2D8C3]/60'
        }
      >
        <div
          className={`max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 grid grid-cols-[1fr_auto_1fr] items-center relative ${
            isScrolled ? 'pt-1.5 pb-1 min-h-[46px] sm:min-h-[52px]' : 'pt-3 sm:pt-4 pb-2.5 sm:pb-3 min-h-[62px] sm:min-h-[76px]'
          }`}
        >
          {/* Left: Mobile Hamburger + Back to Main Store Link */}
          <div className="flex items-center gap-2 sm:gap-3 justify-start z-20 min-w-0">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open Knotsnclub navigation menu"
              aria-expanded={menuOpen}
              className="p-1.5 -ml-1 text-[#641623] hover:opacity-80 transition-transform active:scale-95 rounded cursor-pointer"
            >
              <Menu className={isScrolled ? 'w-5 h-5 sm:w-6 sm:h-6' : 'w-6 h-6 sm:w-7 sm:h-7'} strokeWidth={2.4} />
            </button>

            <a
              href={buildMainStoreUrl('/')}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFDF6]/90 border border-[#641623]/20 hover:bg-[#FFF5CC] text-[#641623] font-ui text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Knotsnco Store</span>
            </a>
          </div>

          {/* Center: Knotsnco Logo (links to main store) + Knotsnclub — Yarn by Knotsnco lockup */}
          <div className="flex flex-col items-center justify-center text-center z-10 px-2">
            <div className="flex items-center gap-2 sm:gap-2.5">
              <a
                href={buildMainStoreUrl('/')}
                title="Visit main Knotsnco store"
                aria-label="Knotsnco main store"
                className="inline-flex items-center transition-transform hover:scale-[1.03] active:scale-97"
              >
                <img
                  src="/logo-knotsnco.png"
                  alt="Knotsnco"
                  className={
                    isScrolled
                      ? 'h-[20px] sm:h-6 w-auto object-contain select-none'
                      : 'h-[22px] sm:h-7 md:h-8 w-auto object-contain select-none'
                  }
                />
              </a>
              <span className="h-4 sm:h-5 w-px bg-[#641623]/30" aria-hidden="true" />
              <a
                href="/"
                onClick={(e) => handleSpaLinkClick(e, () => onNavigate('shop', 'Yarn'))}
                className="font-editorial font-extrabold tracking-[-0.02em] text-[#811B2B] leading-none text-base sm:text-xl md:text-2xl whitespace-nowrap"
              >
                Knotsnclub
              </a>
            </div>
            <span className="text-[#641623] font-label font-semibold text-[9px] sm:text-[10.5px] uppercase tracking-[0.14em] leading-none mt-1 select-none whitespace-nowrap">
              Yarn by Knotsnco
            </span>
          </div>

          {/* Right: Search & Cart */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-3 z-20">
            <button
              type="button"
              onClick={onSearchClick}
              aria-label="Search yarns and products"
              className="p-1.5 sm:p-2 rounded-full text-[#641623] hover:bg-[#FFF5CC] transition-colors cursor-pointer"
            >
              <Search className={isScrolled ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-5 h-5 sm:w-[22px] sm:h-[22px]'} strokeWidth={2.2} />
            </button>

            <button
              type="button"
              onClick={onCartClick}
              aria-label={`Open shopping bag (${cartCount} items)`}
              className="relative p-1.5 sm:p-2 rounded-full text-[#641623] hover:bg-[#FFF5CC] transition-colors cursor-pointer"
            >
              <ShoppingBag className={isScrolled ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-5 h-5 sm:w-[22px] sm:h-[22px]'} strokeWidth={2.2} />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#811B2B] text-[#FFF5CC] text-[10px] font-bold flex items-center justify-center leading-none border border-[#FFFDF8]">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Floating Yarn Navigation Pill Bar */}
        <div className={`w-full relative z-20 px-2 sm:px-4 flex justify-center ${isScrolled ? '-mb-3' : '-mb-4'}`}>
          <nav
            aria-label="Knotsnclub yarn navigation"
            className={`inline-flex items-center gap-0.5 sm:gap-1 bg-[#FFFDF6] border-[1.6px] border-[#641623]/25 rounded-full shadow-[0_5px_16px_rgba(100,22,35,0.10)] max-w-full overflow-x-auto no-scrollbar ${
              isScrolled ? 'px-1.5 sm:px-2.5 py-0.5 sm:py-1' : 'px-2 sm:px-3.5 py-1 sm:py-1.5'
            }`}
          >
            {renderPills(isScrolled)}
          </nav>
        </div>
      </header>

      {/* Mobile Slide-In Navigation Drawer */}
      {menuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Knotsnclub menu"
            data-testid="knotsnclub-nav-drawer"
            className="fixed inset-0 z-[80] flex font-ui"
          >
            <div
              className="fixed inset-0 bg-[#380B12]/40 backdrop-blur-xs"
              onClick={() => setMenuOpen(false)}
            />
            <div className="relative w-[88vw] max-w-[330px] bg-[#FFFDF8] h-dvh shadow-2xl flex flex-col p-5 z-10 border-r-2 border-[#641623]">
              <div className="flex items-center justify-between pb-4 border-b border-[#EFE4D6]">
                <div className="flex flex-col">
                  <span className="font-editorial text-xl font-extrabold text-[#811B2B] leading-none">
                    Knotsnclub
                  </span>
                  <span className="font-label text-[10px] uppercase tracking-[0.14em] text-[#641623]/75 mt-1">
                    Yarn by Knotsnco
                  </span>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="p-1.5 rounded-full hover:bg-[#641623]/10 text-[#641623] cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={2.5} />
                </button>
              </div>

              <nav aria-label="Knotsnclub categories" className="flex-1 py-4 space-y-1.5 overflow-y-auto no-scrollbar">
                {navItems.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    aria-current={item.active ? 'page' : undefined}
                    onClick={(e) =>
                      handleSpaLinkClick(e, () => {
                        setMenuOpen(false);
                        onNavigate('shop', item.category);
                      })
                    }
                    className={`w-full px-4 py-2.5 rounded-xl font-ui font-semibold text-sm flex items-center justify-between transition-colors ${
                      item.active
                        ? 'bg-[#811B2B] text-[#FFF5CC]'
                        : 'text-[#641623] hover:bg-[#FFF5CC]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {item.label === 'Home' && <YarnBallIcon className="w-4 h-4" />}
                      <span>{item.label}</span>
                    </span>
                    <span className="text-xs opacity-70">→</span>
                  </a>
                ))}
              </nav>

              <div className="pt-4 border-t border-[#EFE4D6] space-y-2">
                <a
                  href={buildMainStoreUrl('/')}
                  className="w-full px-4 py-3 rounded-xl bg-[#FFF5CC] hover:bg-[#F8D9D8] border border-[#641623]/20 text-[#641623] font-ui font-bold text-sm flex items-center justify-between transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Main Knotsnco Store</span>
                  </span>
                </a>
                <a
                  href="/account"
                  onClick={(e) =>
                    handleSpaLinkClick(e, () => {
                      setMenuOpen(false);
                      onNavigate('account');
                    })
                  }
                  className="w-full px-4 py-2 rounded-xl text-[#641623]/80 hover:bg-[#D9EEF5]/60 font-ui font-semibold text-xs flex items-center justify-between transition-colors"
                >
                  <span>My Account &amp; Orders</span>
                  <span>→</span>
                </a>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
