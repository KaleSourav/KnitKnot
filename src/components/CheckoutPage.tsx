import { checkoutDrawings } from './bouquet-bar/services/cartLines';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { handleSpaLinkClick } from '../utils/routes';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Lock,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useProducts } from '../context/ProductContext';
import { useOptionalCustomerAuth } from '../context/CustomerAuthContext';
import { calculateCartRewards, isFirstOrderPromoCode } from '../../shared/rewardTiers';
import { RewardMilestoneBar } from './RewardMilestoneBar';
import { CartOffersBox } from './CartOffersBox';
import {
  AlertTriangleIcon,
  DaisyIcon,
  SavingsGlowIcon,
} from './ArtisanIcons';
import {
  computeItemsSubtotal,
  optimizeShopifyImageUrl,
  parsePositivePrice,
} from '../utils/priceResolution';
import { getCartRecommendations } from '../utils/cartRecommendations';
import { hasCompletedOrderBefore, recordCompletedOrder } from '../utils/customerPromo';

interface AddressFormState {
  name: string;
  email: string;
  phone: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  zip: string;
}

interface CheckoutPageProps {
  onBack?: () => void;
  onEditBag?: () => void;
  onNavigateHome?: () => void;
  onNavigateShop?: () => void;
  onOrderComplete?: (orderReference: string) => void;
}

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Other State / UT',
];

const IN_ZONE_TO_STATE: Record<string, string> = {
  AN: 'Other State / UT',
  AP: 'Andhra Pradesh',
  AR: 'Arunachal Pradesh',
  AS: 'Assam',
  BR: 'Bihar',
  CH: 'Chandigarh',
  CG: 'Chhattisgarh',
  CT: 'Chhattisgarh',
  DL: 'Delhi',
  GA: 'Goa',
  GJ: 'Gujarat',
  HR: 'Haryana',
  HP: 'Himachal Pradesh',
  JK: 'Jammu and Kashmir',
  JH: 'Jharkhand',
  KA: 'Karnataka',
  KL: 'Kerala',
  MP: 'Madhya Pradesh',
  MH: 'Maharashtra',
  MN: 'Manipur',
  ML: 'Meghalaya',
  MZ: 'Mizoram',
  NL: 'Nagaland',
  OD: 'Odisha',
  OR: 'Odisha',
  PY: 'Puducherry',
  PB: 'Punjab',
  RJ: 'Rajasthan',
  SK: 'Sikkim',
  TN: 'Tamil Nadu',
  TS: 'Telangana',
  TG: 'Telangana',
  TR: 'Tripura',
  UP: 'Uttar Pradesh',
  UK: 'Uttarakhand',
  UT: 'Uttarakhand',
  WB: 'West Bengal',
};

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  onBack,
  onEditBag,
  onNavigateHome,
  onNavigateShop,
  onOrderComplete,
}) => {
  const {
    checkoutItems,
    items,
    isLoading,
    appliedPromoCode,
    clearPromoCode,
    addQuickItemToCheckout,
    closeCheckout,
    clearCart,
  } = useCart();
  const { products } = useProducts();
  const customerAuth = useOptionalCustomerAuth();

  const [addingAddonId, setAddingAddonId] = useState<string | null>(null);
  const [mobileSummaryExpanded, setMobileSummaryExpanded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<keyof AddressFormState | null>(null);
  const [serverReturningBlocked, setServerReturningBlocked] = useState(false);
  const formAlertRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState<AddressFormState>(() => {
    try {
      const saved = localStorage.getItem('knotsnco_customer_address');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      name: '',
      email: '',
      phone: '',
      address1: '',
      address2: '',
      city: '',
      state: 'Gujarat',
      zip: '',
    };
  });

  // Auto-fill empty checkout contact & address fields from logged-in Shopify Customer Account
  useEffect(() => {
    const cust = customerAuth?.customer;
    if (!cust) return;
    const custEmail = cust.emailAddress?.emailAddress?.trim() || '';
    const rawPhone = cust.phoneNumber?.phoneNumber || cust.defaultAddress?.phoneNumber || '';
    const phone10 = rawPhone.replace(/\D/g, '').slice(-10);
    const fullName =
      cust.displayName || [cust.firstName, cust.lastName].filter(Boolean).join(' ').trim();
    const addr = cust.defaultAddress;
    const mappedState =
      addr?.zoneCode && IN_ZONE_TO_STATE[addr.zoneCode.toUpperCase()]
        ? IN_ZONE_TO_STATE[addr.zoneCode.toUpperCase()]
        : undefined;

    setFormData((prev) => ({
      name: prev.name.trim() ? prev.name : fullName || prev.name,
      email: prev.email.trim() ? prev.email : custEmail || prev.email,
      phone: prev.phone.trim() ? prev.phone : phone10 || prev.phone,
      address1: prev.address1.trim() ? prev.address1 : addr?.address1 || prev.address1,
      address2: prev.address2.trim() ? prev.address2 : addr?.address2 || prev.address2,
      city: prev.city.trim() ? prev.city : addr?.city || prev.city,
      state: mappedState && prev.state === 'Gujarat' && !prev.address1.trim() ? mappedState : prev.state,
      zip: prev.zip.trim() ? prev.zip : addr?.zip || prev.zip,
    }));
  }, [customerAuth?.customer]);

  const activeItems = checkoutItems.length > 0 ? checkoutItems : items;
  const totalQty = activeItems.reduce((acc, it) => acc + it.quantity, 0);

  const { applyPromoCode } = useCart();
  const [firstOrderCheckStatus, setFirstOrderCheckStatus] = useState<'idle' | 'checking' | 'eligible' | 'returning'>('idle');
  const [firstOrderMessage, setFirstOrderMessage] = useState<string | null>(null);
  const [lastVerifiedIdentity, setLastVerifiedIdentity] = useState<string>('');
  const subtotal = computeItemsSubtotal(activeItems);
  const isReturningLocal = hasCompletedOrderBefore(formData.email, formData.phone);
  const effectiveReturningCustomer =
    firstOrderCheckStatus === 'returning'
      ? true
      : firstOrderCheckStatus === 'eligible'
      ? serverReturningBlocked
      : isReturningLocal || serverReturningBlocked;
  const rewards = calculateCartRewards(subtotal, appliedPromoCode, {
    isReturningCustomer: effectiveReturningCustomer,
  });
  const shippingCharge = rewards.shippingCharge;
  const total = Math.round((rewards.finalTotal + shippingCharge) * 100) / 100;
  const hasInvalidPriceItem = activeItems.some((it) => parsePositivePrice(it.price) <= 0);

  // Live Shopify + Redis verification whenever mandatory contact info (email & phone) is entered
  useEffect(() => {
    const code = (appliedPromoCode || '').trim().toUpperCase();
    const email = formData.email.trim().toLowerCase();
    const phoneDigits = formData.phone.replace(/\D/g, '').slice(-10);
    const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const hasValidPhone = phoneDigits.length === 10;

    if (!hasValidEmail || !hasValidPhone) {
      // If a first-order code is already sitting in bag, still catch returning email OR phone early
      if (!isFirstOrderPromoCode(code) || (!hasValidEmail && !hasValidPhone)) {
        setFirstOrderCheckStatus('idle');
        setFirstOrderMessage(null);
        setServerReturningBlocked(false);
        return;
      }
    }

    let cancelled = false;
    if (hasValidEmail && hasValidPhone) {
      setFirstOrderCheckStatus('checking');
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/checkout/validate-promo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            promoCode: isFirstOrderPromoCode(code) ? code : 'WELCOME10',
            email: hasValidEmail ? email : '',
            phone: hasValidPhone ? phoneDigits : '',
            subtotal,
          }),
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          eligible?: boolean;
          isReturningCustomer?: boolean;
          reason?: string;
        };
        if (cancelled) return;

        if (data.eligible === false || data.isReturningCustomer === true) {
          setServerReturningBlocked(true);
          setFirstOrderCheckStatus('returning');
          const returningMsg =
            data.reason ||
            'Shopify found a previous order for this email or mobile number. First-time 10% off (WELCOME10) is valid once per new customer.';
          setFirstOrderMessage(returningMsg);
          recordCompletedOrder({ email, phone: phoneDigits, markDeviceOrdered: false });
          if (isFirstOrderPromoCode(code)) {
            clearPromoCode();
            setErrorMessage(returningMsg);
          }
          return;
        }

        setServerReturningBlocked(false);
        if (hasValidEmail && hasValidPhone && data.isReturningCustomer === false) {
          setFirstOrderCheckStatus('eligible');
          const identityKey = `${email}|${phoneDigits}`;
          if (lastVerifiedIdentity !== identityKey) {
            setLastVerifiedIdentity(identityKey);
            if (!code || code === 'WELCOME5') {
              applyPromoCode('WELCOME10');
            }
          }
          setFirstOrderMessage(
            subtotal >= 2499
              ? 'Shopify verified first-time customer! Your cart automatically qualifies for 20% off with KNOTS20.'
              : 'Shopify verified first-time customer — 10% Off (WELCOME10) unlocked once for this order!'
          );
        }
      } catch {
        // Defer cleanly to server create-order guard on offline/network errors
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [appliedPromoCode, formData.email, formData.phone, subtotal, clearPromoCode, applyPromoCode, lastVerifiedIdentity]);

  const compareAtSavings = useMemo(
    () =>
      activeItems.reduce((sum, it) => {
        const orig = parsePositivePrice(it.originalPrice);
        return orig > it.price ? sum + (orig - it.price) * it.quantity : sum;
      }, 0),
    [activeItems]
  );
  const totalCombinedSavings = compareAtSavings + rewards.discountAmount;

  const checkoutUpsells = useMemo(
    () => getCartRecommendations(activeItems, products, subtotal, { maxResults: 2, maxPrice: 800 }),
    [activeItems, products, subtotal]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const fieldName = e.target.name as keyof AddressFormState;
    setFormData((prev) => ({
      ...prev,
      [fieldName]: e.target.value,
    }));
    if (invalidField === fieldName) setInvalidField(null);
    setErrorMessage(null);
  };

  const validateForm = (): { field: keyof AddressFormState; message: string } | null => {
    if (!formData.name.trim()) {
      return { field: 'name', message: 'Please enter your full name.' };
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      return { field: 'email', message: 'Please enter a valid email address for your order receipt.' };
    }
    const cleanPhone = formData.phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      return { field: 'phone', message: 'Please enter a valid 10-digit mobile number for delivery updates.' };
    }
    if (!formData.address1.trim()) {
      return { field: 'address1', message: 'Please enter your house/flat number and street address.' };
    }
    if (!formData.city.trim()) {
      return { field: 'city', message: 'Please enter your delivery city.' };
    }
    const cleanZip = formData.zip.replace(/\D/g, '');
    if (cleanZip.length < 5) {
      return { field: 'zip', message: 'Please enter a valid 6-digit postal pincode.' };
    }
    return null;
  };

  const scrollToAlert = () => {
    setTimeout(() => {
      formAlertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  };

  const handleStartPayment = async () => {
    if (activeItems.length === 0 || total <= 0 || hasInvalidPriceItem) {
      setErrorMessage(
        'We could not verify pricing for one or more items in your order. Please review your bag before paying.'
      );
      scrollToAlert();
      return;
    }

    const validationError = validateForm();
    if (validationError) {
      setInvalidField(validationError.field);
      setErrorMessage(validationError.message);
      scrollToAlert();
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setInvalidField(null);

    try {
      localStorage.setItem('knotsnco_customer_address', JSON.stringify(formData));
    } catch {}

    try {
      const normalizedEmail = formData.email.trim().toLowerCase();
      const phoneDigits = formData.phone.replace(/\D/g, '').slice(-10);
      let effectivePromoCode = (appliedPromoCode || '').trim().toUpperCase();
      const identityKey = `${normalizedEmail}|${phoneDigits}`;

      // Synchronously verify Shopify first-order eligibility before opening payment
      try {
        const promoRes = await fetch('/api/checkout/validate-promo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            promoCode: isFirstOrderPromoCode(effectivePromoCode) ? effectivePromoCode : 'WELCOME10',
            email: normalizedEmail,
            phone: phoneDigits,
            subtotal,
          }),
        });
        if (promoRes.ok) {
          const promoCheck = (await promoRes.json()) as {
            eligible?: boolean;
            isReturningCustomer?: boolean;
            reason?: string;
          };
          if (promoCheck.isReturningCustomer === true || promoCheck.eligible === false) {
            setServerReturningBlocked(true);
            setFirstOrderCheckStatus('returning');
            recordCompletedOrder({ email: normalizedEmail, phone: phoneDigits, markDeviceOrdered: false });
            if (isFirstOrderPromoCode(effectivePromoCode)) {
              clearPromoCode();
              setErrorMessage(
                promoCheck.reason ||
                  'Shopify found a previous order for this email or phone. First-order 10% off (WELCOME10) was removed — please review your updated total and try again.'
              );
              scrollToAlert();
              setIsSubmitting(false);
              return;
            }
          } else if (promoCheck.isReturningCustomer === false) {
            setServerReturningBlocked(false);
            setFirstOrderCheckStatus('eligible');
            if (lastVerifiedIdentity !== identityKey && (!effectivePromoCode || effectivePromoCode === 'WELCOME5')) {
              effectivePromoCode = 'WELCOME10';
              applyPromoCode('WELCOME10');
              setLastVerifiedIdentity(identityKey);
            }
          }
        }
      } catch {
        // Server create-order endpoint still enforces promo eligibility strictly
      }

      const createRes = await fetch('/api/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bouquetDrawings: checkoutDrawings(activeItems),
          items: activeItems.map((it) => ({
            productId: it.lineId,
            bouquet: it.bouquet,
            variantId: it.variantId,
            title: it.title,
            subtitle: it.subtitle,
            image: it.image,
            unitPrice: it.price,
            quantity: it.quantity,
          })),
          promoCode: effectivePromoCode || undefined,
          customer: {
            name: formData.name.trim(),
            email: normalizedEmail,
            phone: formData.phone.trim(),
          },
          shippingAddress: {
            address1: formData.address1.trim(),
            address2: formData.address2.trim(),
            city: formData.city.trim(),
            state: formData.state.trim(),
            province: formData.state.trim(),
            zip: formData.zip.trim(),
            country: 'India',
            countryCode: 'IN',
          },
        }),
      });

      if (!createRes.ok) {
        const errJson = await createRes.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to initialize checkout session');
      }

      const orderData = await createRes.json();
      const { orderReference, razorpayOrderId, amountInPaise, keyId } = orderData;

      if (typeof window !== 'undefined' && (window as any).Razorpay && keyId && !keyId.includes('placeholder')) {
        const options = {
          key: keyId,
          amount: amountInPaise,
          currency: 'INR',
          name: 'Knotsnco',
          description: `Handmade Order #${orderReference}`,
          image: '/favicon.png',
          order_id: razorpayOrderId,
          handler: async (response: any) => {
            try {
              const verifyRes = await fetch('/api/checkout/verify-payment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderReference,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });

              if (!verifyRes.ok) {
                const verifyErr = await verifyRes.json().catch(() => ({}));
                throw new Error(verifyErr.error || 'Payment signature verification failed.');
              }

              recordCompletedOrder({ email: formData.email, phone: formData.phone });
              if (isFirstOrderPromoCode(appliedPromoCode)) {
                clearPromoCode();
              }
              clearCart();
              closeCheckout();
              if (onOrderComplete) {
                onOrderComplete(orderReference);
              } else {
                window.location.hash = `#order-confirmation?orderRef=${orderReference}`;
              }
            } catch (err: any) {
              setErrorMessage(
                `Verification error: ${err.message}. If funds were debited, our team will verify your payment automatically.`
              );
              scrollToAlert();
            } finally {
              setIsSubmitting(false);
            }
          },
          prefill: {
            name: formData.name,
            email: formData.email,
            contact: formData.phone,
          },
          theme: { color: '#641623' },
          modal: {
            ondismiss: () => setIsSubmitting(false),
          },
        };

        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', (response: any) => {
          setIsSubmitting(false);
          setErrorMessage(
            `Payment failed: ${response.error?.description || 'Transaction was declined.'}`
          );
          scrollToAlert();
        });
        rzp.open();
      } else {
        const mockPaymentId = `pay_mock_${Date.now()}`;
        const verifyRes = await fetch('/api/checkout/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderReference,
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: mockPaymentId,
            razorpay_signature: 'test_signature_valid',
          }),
        });

        if (!verifyRes.ok) {
          const vErr = await verifyRes.json().catch(() => ({}));
          throw new Error(vErr.error || 'Test verification failed');
        }

        recordCompletedOrder({ email: formData.email, phone: formData.phone });
        if (isFirstOrderPromoCode(appliedPromoCode)) {
          clearPromoCode();
        }
        clearCart();
        closeCheckout();
        if (onOrderComplete) {
          onOrderComplete(orderReference);
        } else {
          window.location.hash = `#order-confirmation?orderRef=${orderReference}`;
        }
      }
    } catch (err: any) {
      console.error('[CheckoutPage] Payment initiation error:', err);
      setErrorMessage(err.message || 'An error occurred while launching payment. Please try again.');
      scrollToAlert();
      setIsSubmitting(false);
    }
  };

  const renderInputClass = (field: keyof AddressFormState) =>
    `w-full px-3.5 py-2.5 sm:py-3 rounded-xl border text-base sm:text-sm bg-white outline-none transition-all ${
      invalidField === field
        ? 'border-rose-500 ring-2 ring-rose-200'
        : 'border-[#641623]/20 focus:border-[#641623] focus:ring-2 focus:ring-[#641623]/15'
    }`;

  // Dedicated Focused Checkout Navigation Topbar (steady & clutter-free across breakpoints)
  const renderCheckoutHeader = () => (
    <div className="w-full bg-[#FFFDF8] border-b border-[#641623]/12 sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[#641623]/18 bg-[#FBF8CF]/70 hover:bg-[#FFF5CC] text-[#641623] text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[2.4]" />
            <span>Back</span>
          </button>

          <a
            href="/"
            onClick={(e) => handleSpaLinkClick(e, () => onNavigateHome?.())}
            className="inline-flex items-center cursor-pointer"
          >
            <img
              src="/logo-knotsnco.png"
              alt="knotsnco."
              className="h-6 sm:h-8 w-auto object-contain select-none"
            />
          </a>
        </div>

        {/* Center 3-Step Trust Stepper (Tablet & Desktop) */}
        <nav
          aria-label="Checkout progress"
          className="hidden md:flex items-center gap-2 text-xs font-bold text-[#641623]/65"
        >
          <button
            type="button"
            onClick={onEditBag}
            className="inline-flex items-center gap-1 hover:text-[#641623] cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-700" />
            <span className="text-emerald-800">Bag</span>
          </button>
          <span className="text-[#641623]/30">/</span>
          <span className="px-2.5 py-1 rounded-full bg-[#641623] text-[#FFFDF8]">
            Shipping &amp; Review
          </span>
          <span className="text-[#641623]/30">/</span>
          <span>Razorpay Payment</span>
        </nav>

        {/* Right Encryption & Security Indicator */}
        <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] sm:text-xs font-bold shrink-0">
          <Lock className="w-3.5 h-3.5 stroke-[2.3]" />
          <span className="hidden sm:inline">256-Bit Secure Checkout</span>
          <span className="sm:hidden">Secure</span>
        </div>
      </div>
    </div>
  );

  // Empty cart state when directly visiting #/checkout without items
  if (!isLoading && activeItems.length === 0) {
    return (
      <section className="min-h-[82vh] bg-[#FBF8CF] text-[#2D2424] font-ui flex flex-col">
        {renderCheckoutHeader()}
        <div className="flex-1 max-w-lg mx-auto px-4 py-16 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-3xl bg-[#FFFDF8] border border-[#641623]/15 flex items-center justify-center text-[#641623] shadow-xs mb-4">
            <ShoppingBag className="w-8 h-8" strokeWidth={2} />
          </div>
          <h1 className="font-editorial text-2xl font-bold text-[#6E122B] tracking-[-0.02em]">Your bag is empty</h1>
          <p className="text-sm text-[#2D2424]/75 mt-1.5 mb-6">
            Add handcrafted crochet blooms, plushies, or keychains to begin your checkout.
          </p>
          <button
            type="button"
            onClick={onNavigateShop}
            className="px-6 py-3 rounded-full bg-[#641623] hover:bg-[#52121c] text-white font-bold text-sm shadow-md transition-all cursor-pointer"
          >
            Browse Handcrafted Collection
          </button>
        </div>
      </section>
    );
  }

  // Shared Order Summary Panel Content (rendered cleanly on Desktop sticky sidebar and inside Mobile drawer/bottom section)
  const renderOrderSummaryBody = (idPrefix: string) => (
    <div className="space-y-4">
      <RewardMilestoneBar
        subtotal={subtotal}
        promoCode={appliedPromoCode}
        compact
        isReturningOverride={effectiveReturningCustomer}
      />

      {totalCombinedSavings > 0 && (
        <div className="px-3 py-1.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-[11px] font-extrabold text-center shadow-xs inline-flex w-full items-center justify-center gap-1.5">
          <SavingsGlowIcon className="w-3.5 h-3.5 text-[#FFF5CC] shrink-0" />
          <span>₹{totalCombinedSavings.toLocaleString('en-IN')} Saved so far on this order!</span>
        </div>
      )}

      {(activeItems.length === 0 || total <= 0 || hasInvalidPriceItem) && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          We couldn&apos;t verify the price for one or more items. Please remove ₹0 items from your bag and re-add them before paying.
        </div>
      )}

      {/* Full Itemized Order List (no hidden inner scroll trap on Checkout Page) */}
      <div className="space-y-3 divide-y divide-[#641623]/8">
        {activeItems.map((item, idx) => (
          <div
            key={`${idPrefix}_${item.variantId}_${idx}`}
            className="flex items-center gap-3 pt-2.5 first:pt-0"
          >
            <div className="relative shrink-0">
              <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-[#FBF8CF] border border-[#641623]/12 overflow-hidden flex items-center justify-center">
                {item.image ? (
                  <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                ) : (
                  <DaisyIcon className="w-6 h-6 text-[#641623]/40" />
                )}
              </div>
              <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-[#641623] text-white text-[10px] font-bold flex items-center justify-center border border-white">
                {item.quantity}
              </span>
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="text-xs sm:text-sm font-bold text-[#641623] line-clamp-1">
                {item.title}
              </h4>
              {item.subtitle && (
                <p className="text-[11px] text-[#2D2424]/60 truncate">{item.subtitle}</p>
              )}
              <p className="text-[11px] text-[#2D2424]/70">
                ₹{item.price.toLocaleString('en-IN')} × {item.quantity}
              </p>
            </div>

            <div className="text-right shrink-0">
              {item.originalPrice && item.originalPrice > item.price && (
                <span className="text-[10px] text-[#2D2424]/45 line-through block leading-none">
                  ₹{(item.originalPrice * item.quantity).toLocaleString('en-IN')}
                </span>
              )}
              <div className="text-xs sm:text-sm font-bold text-[#641623]">
                ₹{(item.price * item.quantity).toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Coupon Code & Craft Offers */}
      <CartOffersBox
        subtotal={subtotal}
        compact
        customerEmail={formData.email}
        customerPhone={formData.phone}
        isReturningOverride={effectiveReturningCustomer}
      />

      {/* 1-Tap Add-On Recommendations */}
      {checkoutUpsells.length > 0 && (
        <div className="border-t border-[#641623]/10 pt-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#641623]">
            <span className="uppercase tracking-wider">
              {!rewards.freeShippingUnlocked
                ? 'Add To Unlock Free Delivery'
                : rewards.nextTier
                ? `Add To Unlock ${rewards.nextTier.label}`
                : 'Complete Your Order'}
            </span>
            <span className="text-[#811B2B]/80 font-semibold">1-tap add</span>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {checkoutUpsells.map(({ product: rec, reason, unlocksNextTier }) => {
              const isAddingThis = addingAddonId === rec.id;
              return (
                <div
                  key={`${idPrefix}_upsell_${rec.id}`}
                  className="p-2 rounded-xl bg-[#FBF8CF]/45 border border-[#641623]/12 flex items-center gap-2.5"
                >
                  <img
                    src={optimizeShopifyImageUrl(rec.image, 120)}
                    alt={rec.name}
                    className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[#641623]/10"
                    loading="lazy"
                  />
                  <div className="flex-1 min-w-0">
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded-full text-[9px] font-bold leading-none ${
                        unlocksNextTier
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#FFF5CC] text-[#641623]'
                      }`}
                    >
                      {reason}
                    </span>
                    <p className="text-[11px] font-bold text-[#2D2424] truncate mt-0.5">
                      {rec.name}
                    </p>
                    <p className="text-[11px] font-extrabold text-[#641623]">
                      ₹{rec.price.toLocaleString('en-IN')}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting || isAddingThis || !rec.variantId}
                    onClick={async () => {
                      if (!rec.variantId) return;
                      setAddingAddonId(rec.id);
                      try {
                        await addQuickItemToCheckout({
                          variantId: rec.variantId,
                          title: rec.name,
                          subtitle: rec.category,
                          price: rec.price,
                          quantity: 1,
                          image: rec.image,
                          handle: rec.handle,
                        });
                      } catch (err) {
                        console.error('[CheckoutPage] Add-on failed:', err);
                      } finally {
                        setAddingAddonId(null);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-[#641623]/30 text-[11px] font-bold text-[#641623] hover:bg-[#641623] hover:text-white active:scale-95 transition-all cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {isAddingThis ? '...' : '+ Add'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Itemized Price Breakdown */}
      <div className="border-t border-[#641623]/12 pt-3 space-y-2 text-xs sm:text-sm">
        <div className="flex justify-between text-[#2D2424]/75">
          <span>Items Subtotal ({totalQty} {totalQty === 1 ? 'item' : 'items'})</span>
          <span className="font-semibold text-[#2D2424]">₹{subtotal.toLocaleString('en-IN')}</span>
        </div>

        {rewards.discountAmount > 0 && (
          <div className="flex justify-between text-emerald-700 font-bold">
            <span>
              Discount ({rewards.discountPercent}% Off • {rewards.discountCode})
            </span>
            <span>-₹{rewards.discountAmount.toLocaleString('en-IN')}</span>
          </div>
        )}

        <div className="flex justify-between gap-2 text-[#2D2424]/75">
          <span>
            Handcrafted Insured Delivery
            {!rewards.freeShippingUnlocked && (
              <span className="block text-[10px] text-[#811B2B]/80 font-medium">
                Add ₹{rewards.amountToFreeShipping.toLocaleString('en-IN')} more for free delivery (₹999+)
              </span>
            )}
          </span>
          {shippingCharge === 0 ? (
            <span className="font-bold text-emerald-700 whitespace-nowrap">FREE</span>
          ) : (
            <span className="font-bold text-[#641623] whitespace-nowrap">
              ₹{shippingCharge.toLocaleString('en-IN')}
            </span>
          )}
        </div>

        <div className="border-t border-[#641623]/15 pt-2.5 flex justify-between items-center text-sm sm:text-base">
          <div>
            <span className="font-bold text-[#641623] block leading-tight">Total Payable</span>
            <span className="text-[11px] text-[#2D2424]/60 font-medium">Inclusive of all taxes</span>
          </div>
          <div className="flex items-baseline gap-2">
            {rewards.discountAmount > 0 && (
              <span className="text-xs text-[#2D2424]/45 line-through">
                ₹{(subtotal + shippingCharge).toLocaleString('en-IN')}
              </span>
            )}
            <span className="font-black text-xl sm:text-2xl text-[#641623]">
              ₹{total.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <section
      data-testid="checkout-page"
      className="min-h-screen w-full bg-[#FBF8CF] text-[#2D2424] font-ui pb-24 lg:pb-14"
    >
      {renderCheckoutHeader()}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8">
        {/* Page Heading */}
        <div className="mb-5 sm:mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="font-label text-xs font-medium uppercase tracking-[0.08em] text-[#811B2B]/80">
              Final Step Before Payment
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#6E122B] tracking-[-0.02em] leading-[1.05] mt-0.5">
              Complete Your Handmade Order
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#2D2424]/75 font-medium">
            Crafted by 200+ Surat women artisans • Tracked pan-India delivery
          </p>
        </div>

        {/* Mobile Top Expandable Order Summary Peek (immediately confirms items & payable total before form) */}
        <div className="lg:hidden mb-5 bg-[#FFFDF8] rounded-2xl border border-[#641623]/15 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setMobileSummaryExpanded((prev) => !prev)}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 bg-[#FFF8DF]/65 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#FCE2EB] text-[#641623] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#641623]">
                  <span>{mobileSummaryExpanded ? 'Hide' : 'Show'} order summary</span>
                  {mobileSummaryExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </div>
                <p className="text-[11px] text-[#2D2424]/70 truncate">
                  {totalQty} {totalQty === 1 ? 'item' : 'items'}
                  {totalCombinedSavings > 0
                    ? ` • Saving ₹${totalCombinedSavings.toLocaleString('en-IN')}`
                    : ''}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="font-black text-lg text-[#641623]">
                ₹{total.toLocaleString('en-IN')}
              </span>
            </div>
          </button>

          {mobileSummaryExpanded && (
            <div className="p-4 border-t border-[#641623]/10">
              {renderOrderSummaryBody('mob')}
            </div>
          )}
        </div>

        {/* Form Validation / Payment Error Alert Banner */}
        <div ref={formAlertRef}>
          {errorMessage && (
            <div
              role="alert"
              className="mb-5 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3 shadow-xs"
            >
              <AlertTriangleIcon className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <p className="font-medium">{errorMessage}</p>
            </div>
          )}
        </div>

        {/* Steady Two-Column Checkout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT COLUMN: Contact + Delivery Address + Shipping Method + Payment Preview */}
          <div className="lg:col-span-7 space-y-5">
            {/* Section 1: Contact Information */}
            <div className="bg-[#FFFDF8] p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-[#641623]/12 shadow-xs space-y-4">
              <div className="border-b border-[#641623]/10 pb-3 flex items-center justify-between">
                <h2 className="font-ui font-bold text-base sm:text-lg text-[#641623]">
                  1. Contact Details
                </h2>
                <span className="text-xs font-semibold text-[#641623]/65">
                  For receipt &amp; tracking updates
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="checkout-name" className="block text-xs font-bold text-[#641623] mb-1">
                    Full Name *
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    name="name"
                    autoComplete="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Ananya Sharma"
                    className={renderInputClass('name')}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="checkout-email" className="block text-xs font-bold text-[#641623] mb-1">
                      Email Address *
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="ananya@example.com"
                      className={renderInputClass('email')}
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-bold text-[#641623] mb-1">
                      Mobile Number *
                    </label>
                    <div className="flex items-stretch">
                      <span className="px-3 flex items-center rounded-l-xl border border-r-0 border-[#641623]/20 bg-[#FBF8CF]/60 text-[#641623] text-sm font-bold">
                        +91
                      </span>
                      <input
                        id="checkout-phone"
                        type="tel"
                        name="phone"
                        inputMode="tel"
                        autoComplete="tel"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="10-digit number"
                        maxLength={12}
                        className={`w-full px-3.5 py-2.5 sm:py-3 rounded-r-xl border text-base sm:text-sm bg-white outline-none transition-all ${
                          invalidField === 'phone'
                            ? 'border-rose-500 ring-2 ring-rose-200'
                            : 'border-[#641623]/20 focus:border-[#641623] focus:ring-2 focus:ring-[#641623]/15'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Live Shopify First-Time Customer Verification Indicator */}
                {firstOrderCheckStatus === 'checking' && (
                  <div className="px-3 py-2 rounded-xl bg-[#FFF5CC]/70 border border-[#641623]/15 text-xs font-semibold text-[#641623] flex items-center gap-2">
                    <span className="w-3.5 h-3.5 border-2 border-[#641623]/30 border-t-[#641623] rounded-full animate-spin shrink-0" />
                    <span>Checking Shopify customer history for your first-order 10% offer...</span>
                  </div>
                )}

                {firstOrderCheckStatus === 'eligible' && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>
                      {firstOrderMessage ||
                        (subtotal >= 2499
                          ? 'Shopify verified first-time customer! Your cart automatically qualifies for 20% off with KNOTS20.'
                          : 'Shopify verified first-time customer — 10% Off (WELCOME10) is unlocked once for your first order!')}
                    </span>
                  </div>
                )}

                {firstOrderCheckStatus === 'returning' && (
                  <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 flex items-start gap-2">
                    <AlertTriangleIcon className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      {firstOrderMessage ||
                        'Shopify shows a previous order for this email or mobile number. First-time 10% off (WELCOME10) is valid once per new customer.'}
                    </span>
                  </div>
                )}

                {firstOrderCheckStatus === 'idle' && (
                  <p className="text-[11px] font-medium text-[#641623]/70 bg-[#FBF8CF]/60 border border-[#641623]/12 rounded-xl px-3 py-2">
                    Enter your mandatory email &amp; 10-digit mobile number — Shopify checks automatically if this is your 1st order to unlock 10% off once.
                  </p>
                )}
              </div>
            </div>

            {/* Section 2: Delivery Address */}
            <div className="bg-[#FFFDF8] p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-[#641623]/12 shadow-xs space-y-4">
              <div className="border-b border-[#641623]/10 pb-3 flex items-center justify-between">
                <h2 className="font-ui font-bold text-base sm:text-lg text-[#641623] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#811B2B]" />
                  <span>2. Delivery Address</span>
                </h2>
                <span className="text-xs font-semibold text-emerald-700">Pan-India Delivery</span>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="checkout-address1" className="block text-xs font-bold text-[#641623] mb-1">
                    House / Flat No., Building &amp; Street *
                  </label>
                  <input
                    id="checkout-address1"
                    type="text"
                    name="address1"
                    autoComplete="street-address"
                    value={formData.address1}
                    onChange={handleChange}
                    placeholder="e.g. Flat 402, Lotus Greens, Citylight Road"
                    className={renderInputClass('address1')}
                  />
                </div>

                <div>
                  <label htmlFor="checkout-address2" className="block text-xs font-bold text-[#641623] mb-1">
                    Landmark / Locality (Optional)
                  </label>
                  <input
                    id="checkout-address2"
                    type="text"
                    name="address2"
                    value={formData.address2}
                    onChange={handleChange}
                    placeholder="Near Science Centre"
                    className={renderInputClass('address2')}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label htmlFor="checkout-city" className="block text-xs font-bold text-[#641623] mb-1">
                      City *
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      name="city"
                      autoComplete="address-level2"
                      value={formData.city}
                      onChange={handleChange}
                      placeholder="Surat"
                      className={renderInputClass('city')}
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-state" className="block text-xs font-bold text-[#641623] mb-1">
                      State *
                    </label>
                    <select
                      id="checkout-state"
                      name="state"
                      value={formData.state}
                      onChange={handleChange}
                      className={renderInputClass('state')}
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="checkout-zip" className="block text-xs font-bold text-[#641623] mb-1">
                      Pincode *
                    </label>
                    <input
                      id="checkout-zip"
                      type="text"
                      name="zip"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={formData.zip}
                      onChange={handleChange}
                      placeholder="395007"
                      maxLength={6}
                      className={renderInputClass('zip')}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Transparent Shipping & Dispatch */}
            <div className="bg-[#FFFDF8] p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-[#641623]/12 shadow-xs space-y-3">
              <h2 className="font-ui font-bold text-base sm:text-lg text-[#641623] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#811B2B]" />
                <span>3. Delivery Method</span>
              </h2>

              <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-[#641623] bg-[#FFF8DF]/55 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#641623]">
                    Insured Handcrafted Delivery (Pan-India)
                  </p>
                  <p className="text-xs text-[#2D2424]/75 leading-relaxed">
                    Delivered in 4–7 days (or 8–10 days if crafted fresh when out of stock), with crush-proof packaging and live courier tracking. ₹100 under ₹999 • Free on ₹999+.
                  </p>
                </div>
                {shippingCharge === 0 ? (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold whitespace-nowrap shrink-0">
                    FREE
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full bg-[#641623] text-[#FBF8CF] text-[11px] font-extrabold whitespace-nowrap shrink-0">
                    ₹{shippingCharge}
                  </span>
                )}
              </div>
            </div>

            {/* Section 4: Payment Gateway Clarity Card */}
            <div className="bg-[#FFFDF8] p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-[#641623]/12 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-ui font-bold text-base sm:text-lg text-[#641623] flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#811B2B]" />
                  <span>4. Secure Payment via Razorpay</span>
                </h2>
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              </div>

              <p className="text-xs text-[#2D2424]/75 leading-relaxed">
                Clicking Pay opens the official encrypted Razorpay window cleanly — no unexpected redirects before reviewing your total.
              </p>

              <div className="flex flex-wrap gap-2">
                {['UPI / Google Pay', 'PhonePe / Paytm', 'Visa / Mastercard / RuPay', 'Netbanking'].map(
                  (method) => (
                    <span
                      key={method}
                      className="px-2.5 py-1 rounded-lg bg-[#FBF8CF]/80 border border-[#641623]/12 text-[11px] font-bold text-[#641623]"
                    >
                      {method}
                    </span>
                  )
                )}
              </div>

              {/* Mobile Inline Full Review & Pay Section before sticky footer */}
              <div className="lg:hidden pt-3 border-t border-[#641623]/10 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#641623]">Final Price &amp; Offers</span>
                  <button
                    type="button"
                    onClick={onEditBag}
                    className="text-xs font-bold text-[#811B2B] underline cursor-pointer"
                  >
                    Edit bag
                  </button>
                </div>
                {renderOrderSummaryBody('mob_bottom')}
              </div>
            </div>

            {/* Mobile Trust Reassurance Card */}
            <div className="lg:hidden p-4 rounded-2xl bg-[#FCE2EB]/70 border border-[#641623]/12 text-xs text-[#641623] space-y-1.5">
              <div className="flex items-center gap-2 font-bold">
                <Sparkles className="w-4 h-4" />
                <span>The Knotsnco Artisan Promise</span>
              </div>
              <p className="text-[11px] text-[#2D2424]/80 leading-relaxed">
                Direct Shopify order sync • Delivery in 4–7 days (8–10 days if out of stock) • 24-hour exchange/return for transit damage with unboxing video.
              </p>
            </div>
          </div>

          {/* RIGHT COLUMN (Desktop Sticky Order Summary & Pay Action) */}
          <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            <div className="bg-[#FFFDF8] p-6 rounded-3xl border border-[#641623]/14 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-[#641623]/10 pb-3">
                <h2 className="font-ui font-bold text-lg text-[#641623]">
                  Order Summary ({totalQty} {totalQty === 1 ? 'item' : 'items'})
                </h2>
                <button
                  type="button"
                  onClick={onEditBag}
                  className="text-xs font-bold text-[#811B2B] hover:underline cursor-pointer"
                >
                  Edit bag
                </button>
              </div>

              {renderOrderSummaryBody('desk')}

              <button
                type="button"
                onClick={handleStartPayment}
                disabled={isSubmitting || activeItems.length === 0 || total <= 0 || hasInvalidPriceItem}
                className="w-full py-4 rounded-2xl bg-[#641623] hover:bg-[#52121c] active:scale-[0.99] text-white font-bold text-base shadow-[0_8px_22px_rgba(100,22,35,0.28)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Opening Secure Razorpay...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Pay ₹{total.toLocaleString('en-IN')} via Razorpay</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#2D2424]/70 font-medium">
                <PackageCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Synced directly with Shopify • Instant email &amp; SMS confirmation</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FCE2EB]/65 border border-[#641623]/12 text-xs text-[#641623] space-y-1.5">
              <div className="flex items-center gap-2 font-bold">
                <Sparkles className="w-4 h-4 text-[#641623]" />
                <span>The Knotsnco Artisan Promise</span>
              </div>
              <p className="text-[11px] text-[#2D2424]/80 leading-relaxed">
                Every piece is 100% handcrafted by women artisans in Surat. We offer a 24-hour exchange/return for transit damages with unboxing video.
              </p>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Sticky Bottom Pay Dock (steady visible total + Pay button) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFDF8]/95 backdrop-blur-md border-t border-[#641623]/15 px-4 py-3 shadow-[0_-6px_22px_rgba(100,22,35,0.12)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#641623]/70 block leading-none">
            Total Payable
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="font-black text-lg text-[#641623]">
              ₹{total.toLocaleString('en-IN')}
            </span>
            {rewards.discountAmount > 0 && (
              <span className="text-[11px] text-emerald-700 font-bold">
                ({rewards.discountPercent}% off)
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleStartPayment}
          disabled={isSubmitting || activeItems.length === 0 || total <= 0 || hasInvalidPriceItem}
          className="px-5 py-3 rounded-full bg-[#641623] hover:bg-[#52121c] active:scale-[0.98] text-white font-bold text-sm shadow-md flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60 shrink-0"
        >
          {isSubmitting ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Opening...</span>
            </>
          ) : (
            <>
              <Lock className="w-3.5 h-3.5" />
              <span>Pay ₹{total.toLocaleString('en-IN')}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
            </>
          )}
        </button>
      </div>
    </section>
  );
};
