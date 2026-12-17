import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  User,
} from 'lucide-react';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import type { ShopifyCustomerOrder, ShopifyMoney } from '../services/customerAccount';
import { optimizeShopifyImageUrl } from '../utils/priceResolution';
import { KNOTSNCO_WHATSAPP_DISPLAY, buildWhatsAppUrl } from '../../shared/contact';

interface AccountPageProps {
  onNavigateHome: () => void;
  onNavigateShop: (category?: string) => void;
  onNavigateOrder: (orderRef: string) => void;
}

function formatMoney(money?: ShopifyMoney | null): string {
  const num = Number(money?.amount || 0);
  if (!Number.isFinite(num)) return '₹0';
  const currency = money?.currencyCode === 'INR' || !money?.currencyCode ? '₹' : `${money.currencyCode} `;
  return `${currency}${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function formatOrderDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function formatStatusLabel(raw?: string | null): string {
  if (!raw) return 'Confirmed';
  return raw
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function getFulfillmentBadgeClass(status?: string | null): string {
  const s = (status || '').toUpperCase();
  if (s === 'FULFILLED') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  if (s === 'PARTIALLY_FULFILLED' || s === 'IN_PROGRESS') {
    return 'bg-sky-100 text-sky-900 border-sky-200';
  }
  return 'bg-[#FFF5CC] text-[#641623] border-[#641623]/20';
}

const OrderCard: React.FC<{ order: ShopifyCustomerOrder }> = ({ order }) => {
  const fulfillments = order.fulfillments?.nodes || [];
  const trackingLinks = fulfillments.flatMap((f) => f.trackingInformation || []);

  return (
    <article className="rounded-[24px] border-2 border-[#641623]/15 bg-[#FFFDF8] p-5 sm:p-6 shadow-xs space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#641623]/10 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-ui text-base sm:text-lg font-extrabold text-[#641623]">
              Order {order.name || `#${order.number || ''}`}
            </span>
            {order.financialStatus && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                {formatStatusLabel(order.financialStatus)}
              </span>
            )}
            <span
              className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${getFulfillmentBadgeClass(
                order.fulfillmentStatus
              )}`}
            >
              {formatStatusLabel(order.fulfillmentStatus || 'UNFULFILLED')}
            </span>
          </div>
          <p className="text-xs text-[#2D2424]/65 font-medium">
            Placed on {formatOrderDate(order.processedAt)}
          </p>
        </div>

        <div className="text-left sm:text-right">
          <span className="text-[11px] uppercase tracking-wider font-bold text-[#641623]/60 block">
            Total Paid
          </span>
          <span className="font-ui text-lg font-extrabold text-[#641623]">
            {formatMoney(order.totalPrice)}
          </span>
        </div>
      </div>

      {/* Purchased Items */}
      <div className="space-y-3">
        {(order.lineItems?.nodes || []).map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-3.5 rounded-2xl bg-[#FBF8CF]/45 border border-[#641623]/10 p-3"
          >
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white border border-[#641623]/12 overflow-hidden shrink-0 flex items-center justify-center">
              {item.image?.url ? (
                <img
                  src={optimizeShopifyImageUrl(item.image.url, 160)}
                  alt={item.image.altText || item.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              ) : (
                <Package className="w-6 h-6 text-[#641623]/40" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-[#641623] truncate">{item.title}</h3>
              {item.variantTitle && item.variantTitle !== 'Default Title' && (
                <p className="text-xs text-[#2D2424]/65 truncate">{item.variantTitle}</p>
              )}
              <p className="text-xs font-medium text-[#2D2424]/75 mt-0.5">Qty: {item.quantity}</p>
            </div>

            <div className="text-right shrink-0 text-sm font-bold text-[#641623]">
              {formatMoney(item.totalPrice || item.price)}
            </div>
          </div>
        ))}
      </div>

      {/* Tracking & Address Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#641623]/10 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {trackingLinks.length > 0 ? (
            trackingLinks.map((tr, i) =>
              tr.url ? (
                <a
                  key={`${tr.number || i}`}
                  href={tr.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#641623] text-white font-bold hover:bg-[#811B2B] transition-colors"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>
                    Track{tr.company ? ` (${tr.company})` : ''}
                    {tr.number ? ` #${tr.number}` : ''}
                  </span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : tr.number ? (
                <span
                  key={`${tr.number}-${i}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DEEEF5] text-[#641623] font-bold"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>
                    {tr.company ? `${tr.company}: ` : 'Tracking: '}
                    {tr.number}
                  </span>
                </span>
              ) : null
            )
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[#2D2424]/70 font-medium">
              <Truck className="w-3.5 h-3.5 text-[#811B2B]" />
              <span>
                {order.fulfillmentStatus === 'FULFILLED'
                  ? 'Dispatched — tracking shared on your receipt email'
                  : 'Handcrafting your piece with care — courier tracking updates once dispatched'}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {order.statusPageUrl && (
            <a
              href={order.statusPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#641623]/25 bg-white text-[#641623] font-bold hover:bg-[#FFF5CC] transition-colors"
            >
              <span>Order Receipt</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      {order.shippingAddress?.address1 && (
        <div className="text-[11px] text-[#2D2424]/70 flex items-start gap-1.5 pt-1">
          <MapPin className="w-3.5 h-3.5 text-[#811B2B] shrink-0 mt-0.5" />
          <span>
            Delivering to:{' '}
            {[
              order.shippingAddress.name,
              order.shippingAddress.address1,
              order.shippingAddress.city,
              order.shippingAddress.zoneCode,
              order.shippingAddress.zip,
            ]
              .filter(Boolean)
              .join(', ')}
          </span>
        </div>
      )}
    </article>
  );
};

export const AccountPage: React.FC<AccountPageProps> = ({
  onNavigateHome,
  onNavigateShop,
  onNavigateOrder,
}) => {
  const {
    isAuthenticated,
    isLoading,
    isExchangingCode,
    error,
    customer,
    orders,
    login,
    logout,
    refreshAccount,
    clearError,
  } = useCustomerAuth();

  const [lookupRef, setLookupRef] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleSignInClick = async () => {
    setIsLoggingIn(true);
    try {
      await login();
    } catch {
      setIsLoggingIn(false);
    }
  };

  const handleRefLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupRef.trim().toUpperCase();
    if (!cleaned) {
      setLookupError('Please enter your order reference (e.g. KNOTS-1797...).');
      return;
    }
    setLookupError(null);
    onNavigateOrder(cleaned);
  };

  const email = customer?.emailAddress?.emailAddress || '';
  const phone = customer?.phoneNumber?.phoneNumber || customer?.defaultAddress?.phoneNumber || '';
  const displayName =
    customer?.displayName ||
    [customer?.firstName, customer?.lastName].filter(Boolean).join(' ') ||
    'Valued Customer';
  const addr = customer?.defaultAddress;

  return (
    <section className="min-h-[82vh] bg-[#FBF8CF] text-[#2D2424] font-ui px-4 sm:px-6 py-10 sm:py-16">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Breadcrumb */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onNavigateHome}
            className="text-xs font-bold text-[#641623] hover:underline cursor-pointer"
          >
            ← Back to Knotsnco Home
          </button>
          <span className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#DEEEF5] border border-[#641623]/15 text-[#641623]">
            Shopify Customer Account
          </span>
        </div>

        {(isLoading || isExchangingCode) && !isAuthenticated && (
          <div className="rounded-[28px] border-2 border-[#641623]/15 bg-[#FFFDF8] p-10 text-center space-y-3 shadow-xs">
            <div className="w-10 h-10 mx-auto border-4 border-[#641623]/20 border-t-[#641623] rounded-full animate-spin" />
            <p className="font-ui font-bold text-[#641623]">
              {isExchangingCode
                ? 'Completing secure Shopify login & loading your orders...'
                : 'Checking your Shopify account session...'}
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-bold underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {!isLoading && !isExchangingCode && !isAuthenticated && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Primary Shopify Customer Login Card */}
            <div className="lg:col-span-7 rounded-[28px] border-[3px] border-[#641623] bg-[#FFFDF8] p-6 sm:p-8 shadow-[8px_8px_0_0_#641623] space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-[#FFF5CC] border-2 border-[#641623] flex items-center justify-center text-[#641623]">
                <User className="w-7 h-7" strokeWidth={2.3} />
              </div>

              <div>
                <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#6E122B] tracking-[-0.02em]">
                  My Account &amp; Orders
                </h1>
                <p className="text-sm text-[#2D2424]/80 mt-2 leading-relaxed">
                  Sign in with your <strong>Shopify Customer Account</strong> using a fast,
                  passwordless <strong>6-digit email verification code</strong> — automatically
                  loading all orders placed under your email address, saved addresses, and live
                  tracking links.
                </p>
              </div>

              <button
                type="button"
                onClick={handleSignInClick}
                disabled={isLoggingIn}
                className="w-full py-3.5 px-6 rounded-full bg-[#641623] hover:bg-[#811B2B] text-[#FBF8CF] font-ui font-bold text-sm sm:text-base uppercase tracking-[0.05em] border-2 border-[#3F0812] shadow-[0_4px_0_0_#3F0812] active:translate-y-[2px] transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-70"
              >
                <LogIn className="w-4 h-4" />
                <span>{isLoggingIn ? 'Redirecting to Shopify...' : 'Sign In with Shopify (Email Code)'}</span>
              </button>

              <div className="rounded-2xl bg-[#FBF8CF]/75 border border-[#641623]/12 p-3.5 text-xs text-[#641623]/85 space-y-1.5">
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Works even if you checked out as a guest</span>
                </p>
                <p className="text-[11px] leading-relaxed text-[#2D2424]/75">
                  Enter the same email address you used at Checkout and Shopify will automatically
                  display all your past Knotsnco orders.
                </p>
              </div>
            </div>

            {/* Side Card: Reference Number Quick Lookup + WhatsApp Support */}
            <div className="lg:col-span-5 space-y-4">
              <form
                onSubmit={handleRefLookup}
                className="rounded-[24px] border-2 border-[#641623]/18 bg-[#FFFDF8] p-5 space-y-3 shadow-xs"
              >
                <h2 className="font-ui font-bold text-base text-[#641623] flex items-center gap-2">
                  <Search className="w-4 h-4 text-[#811B2B]" />
                  <span>Quick Order Lookup</span>
                </h2>
                <p className="text-xs text-[#2D2424]/70">
                  Have your checkout reference (e.g. <span className="font-mono font-bold">KNOTS-...</span>)? View its summary right away.
                </p>
                <input
                  type="text"
                  value={lookupRef}
                  onChange={(e) => {
                    setLookupRef(e.target.value);
                    if (lookupError) setLookupError(null);
                  }}
                  placeholder="Enter KNOTS-... reference"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#641623]/20 bg-white text-sm focus:outline-none focus:border-[#641623]"
                />
                {lookupError && <p className="text-xs text-rose-700 font-medium">{lookupError}</p>}
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-[#FFF5CC] hover:bg-[#FFE99E] border border-[#641623]/25 text-[#641623] font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
                >
                  View Order Receipt
                </button>
              </form>

              <div className="rounded-[24px] border-2 border-[#641623]/15 bg-[#DEEEF5]/70 p-5 space-y-2.5">
                <p className="text-xs font-bold text-[#641623]">Need help with an order?</p>
                <a
                  href={buildWhatsAppUrl('Hi Knotsnco team! I need help checking my order status.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#641623] text-white text-xs font-bold hover:bg-[#811B2B] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Support ({KNOTSNCO_WHATSAPP_DISPLAY})</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {isAuthenticated && customer && (
          <div className="space-y-6">
            {/* Customer Profile Summary Card */}
            <div className="rounded-[28px] border-[3px] border-[#641623] bg-[#FFFDF8] p-5 sm:p-7 shadow-[8px_8px_0_0_#641623] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-14 h-14 rounded-2xl bg-[#FFF5CC] border-2 border-[#641623] flex items-center justify-center text-[#641623] shrink-0 font-editorial font-bold text-2xl">
                  {(displayName.trim()[0] || 'K').toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-editorial text-2xl font-bold text-[#6E122B] truncate">
                      Hi, {displayName}!
                    </h1>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      Shopify Verified
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#2D2424]/75 truncate">
                    {email}
                    {phone ? ` • ${phone}` : ''}
                  </p>
                  {addr?.address1 && (
                    <p className="text-[11px] text-[#2D2424]/60 mt-0.5 truncate">
                      Saved address: {[addr.address1, addr.city, addr.zip].filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => refreshAccount()}
                  disabled={isLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border-2 border-[#641623]/25 bg-white hover:bg-[#FFF5CC] text-[#641623] text-xs font-bold cursor-pointer transition-colors disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#641623] hover:bg-[#811B2B] text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            {/* First-Order Reward Status Banner */}
            <div className="rounded-2xl border border-[#641623]/15 bg-[#FFF5CC]/80 px-4 py-3 text-xs text-[#641623] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <Sparkles className="w-4 h-4 text-[#811B2B] shrink-0" />
                {orders.length === 0 ? (
                  <span>
                    First-time buyer perk ready: Enjoy <strong>10% off (`WELCOME10`)</strong> on
                    your first checkout!
                  </span>
                ) : (
                  <span>
                    You&apos;ve placed <strong>{orders.length}</strong>{' '}
                    {orders.length === 1 ? 'order' : 'orders'} with us — unlock{' '}
                    <strong>10% off on ₹1,499+ (`KNOTS10`)</strong> &amp;{' '}
                    <strong>20% off on ₹2,499+ (`KNOTS20`)</strong> on your next order!
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onNavigateShop('all')}
                className="inline-flex items-center gap-1 font-bold text-[#811B2B] hover:underline cursor-pointer"
              >
                <span>Shop New Blooms</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* My Orders List */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading-playful text-2xl font-bold text-[#6E122B]">
                  My Orders ({orders.length})
                </h2>
              </div>

              {orders.length === 0 ? (
                <div className="rounded-[24px] border-2 border-dashed border-[#641623]/25 bg-[#FFFDF8] p-10 text-center space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#DEEEF5] flex items-center justify-center text-[#641623]">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-ui font-bold text-lg text-[#641623]">
                      No orders under this email yet
                    </h3>
                    <p className="text-xs sm:text-sm text-[#2D2424]/70 max-w-md mx-auto">
                      Once you place an order using <strong>{email}</strong>, it will appear right
                      here with live fulfillment &amp; tracking updates.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateShop('all')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#641623] text-white font-bold text-sm hover:bg-[#811B2B] transition-colors cursor-pointer"
                  >
                    <span>Explore Crochet Collection</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => (
                    <OrderCard key={order.id} order={order} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default AccountPage;
