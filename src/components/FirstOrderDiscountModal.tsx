import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { useCart } from '../context/CartContext';

const LS_WELCOME_POPUP_KEY = 'knotsnco_welcome10_popup';
const DISMISS_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const PROMO_CODE = 'WELCOME10';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface StoredPopupState {
  status: 'dismissed' | 'claimed';
  ts: number;
  email?: string;
}

function shouldShowOnSiteOpen(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(LS_WELCOME_POPUP_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as StoredPopupState;
    if (parsed.status === 'claimed') return false;
    if (parsed.status === 'dismissed' && typeof parsed.ts === 'number') {
      return Date.now() - parsed.ts >= DISMISS_COOLDOWN_MS;
    }
  } catch {
    return true;
  }
  return true;
}

function persistPopupState(state: StoredPopupState): void {
  try {
    localStorage.setItem(LS_WELCOME_POPUP_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

interface FirstOrderDiscountModalProps {
  blocked?: boolean;
}

/**
 * First-order 10% discount signup popup built with a native <dialog> top-layer modal,
 * progressive closedby="any" light-dismiss with pointer fallback, and Knotsnco theme styling.
 */
export const FirstOrderDiscountModal: React.FC<FirstOrderDiscountModalProps> = ({
  blocked = false,
}) => {
  const { applyPromoCode } = useCart();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const hasAttemptedShowRef = useRef(false);

  const headingId = useId();
  const emailInputId = useId();
  const emailErrorId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [hasInteracted, setHasInteracted] = useState(false);
  const [hasBlurred, setHasBlurred] = useState(false);
  const [submittedInvalid, setSubmittedInvalid] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isClaimed, setIsClaimed] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  // Auto-open once when the site opens cleanly (deferred slightly past initial paint)
  useEffect(() => {
    if (blocked || isOpen || hasAttemptedShowRef.current || !shouldShowOnSiteOpen()) {
      return;
    }

    const timer = window.setTimeout(() => {
      const dialog = dialogRef.current;
      if (!dialog || dialog.open || blocked || !shouldShowOnSiteOpen()) return;
      hasAttemptedShowRef.current = true;
      try {
        dialog.showModal();
        emailInputRef.current?.focus({ preventScroll: true });
        setIsOpen(true);
      } catch {
        // Ignore if another top-layer element prevents showModal
      }
    }, 550);

    return () => window.clearTimeout(timer);
  }, [blocked, isOpen]);

  // Fallback light-dismiss for browsers without native <dialog closedby="any"> (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutsideCard = (e: PointerEvent): boolean => {
      const targetRect = (cardRef.current ?? dialog).getBoundingClientRect();
      return (
        e.clientX < targetRect.left ||
        e.clientX > targetRect.right ||
        e.clientY < targetRect.top ||
        e.clientY > targetRect.bottom
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutsideCard(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutsideCard(e) && dialog.open) {
        dialog.close('backdrop');
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    setIsOpen(false);
    if (!isClaimed) {
      persistPopupState({ status: 'dismissed', ts: Date.now() });
    }
  };

  const handleCloseClick = (reason: string) => {
    dialogRef.current?.close(reason);
  };

  const validateEmailValue = (rawValue: string): string | null => {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      return 'Please enter your email address to get 10% off.';
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      return 'Enter an email address in the format you@example.com.';
    }
    return null;
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
    setEmail(nextVal);
    if (!hasInteracted) setHasInteracted(true);
    e.currentTarget.setCustomValidity('');

    if (hasBlurred || submittedInvalid) {
      const nextErr = validateEmailValue(nextVal);
      setErrorMessage(nextErr);
      if (!nextErr) {
        setSubmittedInvalid(false);
        setAnnouncement('');
      }
    }
  };

  const handleEmailBlur = () => {
    setHasBlurred(true);
    if (!hasInteracted && !email.trim()) return;
    const nextErr = validateEmailValue(email);
    setErrorMessage(nextErr);
    if (nextErr) {
      emailInputRef.current?.setCustomValidity(nextErr);
      setAnnouncement(nextErr);
    } else {
      emailInputRef.current?.setCustomValidity('');
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim().toLowerCase();
    const validationErr = validateEmailValue(trimmedEmail);
    if (validationErr) {
      setHasInteracted(true);
      setHasBlurred(true);
      setSubmittedInvalid(true);
      setErrorMessage(validationErr);
      emailInputRef.current?.setCustomValidity(validationErr);
      setAnnouncement(validationErr);
      emailInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    emailInputRef.current?.setCustomValidity('');

    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail }),
      }).catch(() => null);

      const body = res
        ? ((await res.json().catch(() => ({}))) as {
            error?: string;
            eligible?: boolean;
            isReturningCustomer?: boolean;
            reason?: string;
          })
        : {};

      if (res && res.status === 400) {
        const msg = body.error || 'Enter an email address in the format you@example.com.';
        setSubmittedInvalid(true);
        setErrorMessage(msg);
        setAnnouncement(msg);
        emailInputRef.current?.focus();
        return;
      }

      if (body.eligible === false || body.isReturningCustomer === true) {
        const returningMsg =
          body.reason ||
          'Shopify shows a prior order with this email. The 10% welcome discount (WELCOME10) is valid once for first-time customers only.';
        setSubmittedInvalid(true);
        setHasBlurred(true);
        setErrorMessage(returningMsg);
        setAnnouncement(returningMsg);
        return;
      }

      applyPromoCode(PROMO_CODE);
      persistPopupState({ status: 'claimed', ts: Date.now(), email: trimmedEmail });
      setIsClaimed(true);
      setAnnouncement(
        `Discount unlocked. Code ${PROMO_CODE} for 10% off your first order has been applied and will be verified at checkout via Shopify.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(PROMO_CODE);
      setCopiedCode(true);
      setAnnouncement(`Copied code ${PROMO_CODE} to clipboard.`);
      window.setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      setCopiedCode(false);
    }
  };

  const showError = Boolean(errorMessage && (hasBlurred || submittedInvalid));

  return (
    <>
      <dialog
        ref={dialogRef}
        id="first-order-discount-dialog"
        aria-labelledby={headingId}
        onClose={handleDialogClose}
        className="first-order-dialog"
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <div
          ref={cardRef}
          className="relative w-full max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[28px] bg-[#FFFDF5] border-[2.5px] border-[#641623] shadow-[0_24px_56px_rgba(68,12,24,0.34)] px-6 py-7 sm:px-8 sm:py-9 text-center font-ui text-[#641623]"
        >
          {/* Top-right Close Button */}
          <button
            type="button"
            onClick={() => handleCloseClick('close')}
            aria-label="Close first-order 10% discount popup"
            className="absolute top-2.5 right-2.5 w-11 h-11 rounded-full inline-flex items-center justify-center text-[#641623]/75 hover:text-[#641623] hover:bg-[#FFF5CC] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#641623]"
          >
            <X className="w-5 h-5" strokeWidth={2.2} aria-hidden="true" />
          </button>

          {!isClaimed ? (
            <div className="pt-2 flex flex-col items-center">
              <p className="font-handwritten font-semibold text-xl sm:text-2xl text-[#811B2B] -rotate-1 mb-1 select-none">
                welcome to knotsnco.
              </p>

              <h1
                id={headingId}
                className="font-rounded font-bold text-[26px] sm:text-[32px] leading-[1.06] tracking-[-0.02em] text-[#7D1935] uppercase max-w-[16ch] mx-auto"
              >
                GET{' '}
                <span className="inline-block px-2 py-0.5 mx-0.5 rounded-lg bg-[#FFE24A] text-[#4A0B1B] -rotate-1 shadow-[0_2px_0_0_rgba(100,22,35,0.2)]">
                  10% OFF
                </span>{' '}
                YOUR FIRST ORDER.
              </h1>

              <p className="mt-2 font-ui font-medium text-sm sm:text-[15px] text-[#641623]/80 max-w-[30ch]">
                Sign up to receive your discount.
              </p>

              <form
                noValidate
                onSubmit={handleSubmit}
                className="w-full mt-6 flex flex-col items-stretch text-left"
              >
                <label
                  htmlFor={emailInputId}
                  className="font-ui font-semibold text-xs text-[#641623] mb-1.5 ml-1"
                >
                  Email
                </label>

                <input
                  ref={emailInputRef}
                  id={emailInputId}
                  name="email"
                  type="email"
                  required
                  autoFocus
                  value={email}
                  onChange={handleEmailChange}
                  onBlur={handleEmailBlur}
                  autoComplete="email"
                  inputMode="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  placeholder="you@example.com"
                  aria-invalid={showError ? 'true' : 'false'}
                  aria-describedby={showError ? emailErrorId : undefined}
                  className={`first-order-email w-full min-h-[48px] px-4 py-3 rounded-xl border-[2px] bg-white font-ui text-base text-[#2D2424] placeholder:text-[#641623]/45 transition-colors focus-visible:outline-none focus-visible:border-[#641623] focus-visible:ring-2 focus-visible:ring-[#FFE24A] ${
                    showError ? 'user-invalid-fallback border-[#be123c] bg-[#fff1f2]' : 'border-[#641623]/30'
                  }`}
                />

                {showError && (
                  <p
                    id={emailErrorId}
                    className="mt-1.5 text-xs font-medium text-[#be123c] flex items-start gap-1.5 ml-1"
                  >
                    <span role="img" aria-label="Error" className="shrink-0">
                      !
                    </span>
                    <span>{errorMessage}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-4 w-full min-h-[50px] px-6 py-3 rounded-full bg-[#641623] hover:bg-[#811B2B] text-[#FBF8CF] font-ui font-semibold text-sm sm:text-[15px] tracking-[0.05em] uppercase border-[2px] border-[#3F0812] shadow-[0_4px_0_0_#3F0812] hover:translate-y-[1px] hover:shadow-[0_3px_0_0_#3F0812] active:translate-y-[3px] active:shadow-[0_1px_0_0_#3F0812] disabled:opacity-70 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#641623]"
                >
                  {isSubmitting ? 'UNLOCKING 10% OFF...' : 'SIGN ME UP!'}
                </button>
              </form>

              <button
                type="button"
                onClick={() => handleCloseClick('dismiss')}
                className="mt-2.5 min-h-[44px] px-4 inline-flex items-center justify-center font-ui font-semibold text-xs tracking-[0.05em] uppercase text-[#641623]/65 hover:text-[#641623] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#641623] rounded-full"
              >
                NO, THANKS
              </button>
            </div>
          ) : (
            <div className="pt-2 flex flex-col items-center">
              <p className="font-handwritten font-semibold text-xl sm:text-2xl text-[#811B2B] -rotate-1 mb-2 select-none">
                made with love for you
              </p>

              <h1
                id={headingId}
                className="font-rounded font-bold text-[24px] sm:text-[30px] leading-[1.1] tracking-[-0.02em] text-[#7D1935] uppercase"
              >
                10% OFF UNLOCKED!
              </h1>

              <p className="mt-2.5 font-ui font-medium text-sm text-[#641623]/80 max-w-[32ch]">
                Your first-order code is applied to your bag (verified once at checkout via Shopify with your mandatory email &amp; phone):
              </p>

              <div className="w-full mt-5 p-3.5 rounded-2xl bg-[#FFF5CC] border-[2px] border-dashed border-[#641623] flex items-center justify-between gap-3">
                <span className="font-ui tabular-nums font-bold text-lg tracking-[0.14em] text-[#4A0B1B] pl-1 select-all">
                  {PROMO_CODE}
                </span>

                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-white border-[1.5px] border-[#641623] text-[#641623] hover:bg-[#FBF8CF] text-xs font-ui font-semibold uppercase tracking-[0.05em] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleCloseClick('claimed')}
                className="mt-5 w-full min-h-[50px] px-6 py-3 rounded-full bg-[#641623] hover:bg-[#811B2B] text-[#FBF8CF] font-ui font-semibold text-sm tracking-[0.05em] uppercase border-[2px] border-[#3F0812] shadow-[0_4px_0_0_#3F0812] hover:translate-y-[1px] hover:shadow-[0_3px_0_0_#3F0812] active:translate-y-[3px] active:shadow-[0_1px_0_0_#3F0812] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#641623]"
              >
                START SHOPPING
              </button>
            </div>
          )}

          {/* Single polite live region for dynamic error and confirmation updates */}
          <div className="sr-only" aria-live="polite" role="status">
            {announcement}
          </div>
        </div>
      </dialog>
    </>
  );
};
