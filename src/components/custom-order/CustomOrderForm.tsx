import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  MessageCircle,
  Minus,
  PartyPopper,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  KNOTSNCO_EMAIL,
  KNOTSNCO_WHATSAPP_DISPLAY,
  buildWhatsAppUrl,
} from '../../../shared/contact';
import {
  BUDGET_RANGES,
  MAX_DESCRIPTION_LENGTH,
  MAX_QUANTITY,
  SIZE_OPTIONS,
  validateCustomOrderPayload,
  type CustomOrderImageRef,
  type CustomOrderPayload,
} from '../../../shared/customOrders';
import { CustomOrderValidationError, submitCustomOrder, type SubmitResult } from '../../lib/customOrdersApi';
import { ImageUploader } from './ImageUploader';

interface CustomOrderFormProps {
  onSubmitted: (result: SubmitResult) => void;
}

interface Draft {
  referenceImages: CustomOrderImageRef[];
  colourDescription: string;
  preferredSize: string;
  productDescription: string;
  budgetRange: string;
  requiredByDate: string;
  preferredMaterial: string;
  quantity: number;
  personalisation: string;
  customer: {
    name: string;
    email: string;
    phone: string;
    city: string;
    state: string;
    pinCode: string;
    contactPreference: string;
  };
  consent: boolean;
}

const DRAFT_KEY = 'knotsnco:custom-order:draft:v2';
const SUBMISSION_KEY = 'knotsnco:custom-order:submission-id:v2';

const createEmptyDraft = (): Draft => ({
  referenceImages: [],
  colourDescription: '',
  preferredSize: '',
  productDescription: '',
  budgetRange: '',
  requiredByDate: '',
  preferredMaterial: '',
  quantity: 1,
  personalisation: '',
  customer: { name: '', email: '', phone: '', city: '', state: '', pinCode: '', contactPreference: '' },
  consent: false,
});

const STEPS = [
  { id: 'idea', label: 'Your Idea' },
  { id: 'contact', label: 'Contact & Review' },
] as const;

const STEP_FIELDS: Record<number, string[]> = {
  0: [
    'referenceImages',
    'colourDescription',
    'preferredSize',
    'productDescription',
    'budgetRange',
    'requiredByDate',
    'preferredMaterial',
    'quantity',
    'personalisation',
  ],
  1: [
    'customer.name',
    'customer.email',
    'customer.phone',
    'customer.city',
    'customer.state',
    'customer.pinCode',
    'consent',
  ],
};

// ─── Small field primitives ──────────────────────────────────────────────────

const Label: React.FC<{ htmlFor?: string; children: React.ReactNode; required?: boolean; hint?: string }> = ({
  htmlFor,
  children,
  required,
  hint,
}) => (
  <label htmlFor={htmlFor} className="block font-ui text-sm font-semibold text-[#2D2424]">
    {children}
    {required && <span className="text-[#D2312B]"> *</span>}
    {hint && <span className="mt-0.5 block text-xs font-normal text-[#2D2424]/60">{hint}</span>}
  </label>
);

const FieldError: React.FC<{ id?: string; message?: string }> = ({ id, message }) =>
  message ? (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-[#D2312B]">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2.6} />
      {message}
    </p>
  ) : null;

interface TextInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  type?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  maxLength?: number;
}

const TextInput: React.FC<TextInputProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  error,
  hint,
  required,
  type = 'text',
  inputMode,
  maxLength,
}) => (
  <div>
    <Label htmlFor={id} required={required} hint={hint}>
      {label}
    </Label>
    <input
      id={id}
      type={type}
      inputMode={inputMode}
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={(e) => onChange(e.target.value)}
      className={[
        'mt-2 w-full rounded-2xl border-2 bg-[#FFFEF8] px-4 py-3 font-ui text-sm text-[#2D2424] outline-none transition',
        'placeholder:text-[#2D2424]/35 focus:ring-4 focus:ring-[#811B2B]/15',
        error ? 'border-[#D2312B]' : 'border-[#811B2B]/25 focus:border-[#811B2B]',
      ].join(' ')}
    />
    <FieldError id={`${id}-error`} message={error} />
  </div>
);

const TextArea: React.FC<Omit<TextInputProps, 'type' | 'inputMode'> & { rows?: number }> = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  error,
  hint,
  required,
  maxLength,
  rows = 5,
}) => (
  <div>
    <Label htmlFor={id} required={required} hint={hint}>
      {label}
    </Label>
    <textarea
      id={id}
      rows={rows}
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={(e) => onChange(e.target.value)}
      className={[
        'mt-2 w-full resize-y rounded-2xl border-2 bg-[#FFFEF8] px-4 py-3 font-ui text-sm leading-relaxed text-[#2D2424] outline-none transition',
        'placeholder:text-[#2D2424]/35 focus:ring-4 focus:ring-[#811B2B]/15',
        error ? 'border-[#D2312B]' : 'border-[#811B2B]/25 focus:border-[#811B2B]',
      ].join(' ')}
    />
    {maxLength && (
      <p className="mt-1 text-right text-xs text-[#2D2424]/50">
        {value.length}/{maxLength}
      </p>
    )}
    <FieldError id={`${id}-error`} message={error} />
  </div>
);

const Chip: React.FC<{
  label: string;
  selected: boolean;
  onClick: () => void;
  tone?: 'default' | 'budget';
}> = ({ label, selected, onClick, tone = 'default' }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={selected}
    className={[
      'rounded-full border-2 px-4 py-2 font-ui text-sm font-medium transition-all duration-150',
      selected
        ? 'border-[#811B2B] bg-[#811B2B] text-[#FFFEF8] shadow-[3px_3px_0_0_#641623]'
        : 'border-[#811B2B]/30 bg-[#FFFEF8] text-[#2D2424]/85 hover:border-[#811B2B] hover:bg-[#FFF5CC]',
      tone === 'budget' ? 'font-semibold' : '',
    ].join(' ')}
  >
    {selected && <Check className="mr-1.5 inline h-3.5 w-3.5" strokeWidth={3} />}
    {label}
  </button>
);

const SelectField: React.FC<{
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
  error?: string;
  hint?: string;
}> = ({ id, label, value, onChange, options, placeholder, error, hint }) => (
  <div>
    <Label htmlFor={id} hint={hint}>
      {label}
    </Label>
    <select
      id={id}
      value={value}
      aria-invalid={Boolean(error)}
      onChange={(e) => onChange(e.target.value)}
      className={[
        'mt-2 w-full rounded-2xl border-2 bg-[#FFFEF8] px-4 py-3 font-ui text-sm text-[#2D2424] outline-none transition focus:ring-4 focus:ring-[#811B2B]/15',
        error ? 'border-[#D2312B]' : 'border-[#811B2B]/25 focus:border-[#811B2B]',
      ].join(' ')}
    >
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
    <FieldError message={error} />
  </div>
);

const StepPanel: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div>
    <h3 className="font-heading-playful text-2xl font-bold text-[#2D2424] sm:text-[28px]">{title}</h3>
    <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#2D2424]/70">{subtitle}</p>
    <div className="mt-7 space-y-7">{children}</div>
  </div>
);

// ─── Main form ───────────────────────────────────────────────────────────────

export const CustomOrderForm: React.FC<CustomOrderFormProps> = ({ onSubmitted }) => {
  const [draft, setDraft] = useState<Draft>(createEmptyDraft);
  const [step, setStep] = useState<number>(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isUploading, setIsUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const stepContainerRef = useRef<HTMLDivElement>(null);
  const submissionIdRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `kco-${Date.now()}`
  );

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const updateCustomer = (key: keyof Draft['customer'], value: string) =>
    setDraft((prev) => ({ ...prev, customer: { ...prev.customer, [key]: value } }));

  const toPayload = (d: Draft): CustomOrderPayload => ({
    productCategory: '',
    productDescription: d.productDescription,
    referenceImages: d.referenceImages,
    personalisation: d.personalisation || undefined,
    preferredSize: d.preferredSize,
    quantity: d.quantity,
    colours: [],
    colourDescription: d.colourDescription || undefined,
    preferredMaterial: d.preferredMaterial || undefined,
    preferredStyle: '',
    budgetRange: d.budgetRange,
    requiredBy: d.requiredByDate ? 'Specific Date' : '',
    requiredByDate: d.requiredByDate || undefined,
    customer: d.customer,
    consent: d.consent,
  });

  /** Validates the whole draft, then reports only the errors relevant to `targetStep`. */
  const validateStep = (targetStep: number, d: Draft): Record<string, string> => {
    const { errors: all } = validateCustomOrderPayload(toPayload(d));
    const keys = STEP_FIELDS[targetStep] || [];
    const filtered: Record<string, string> = {};
    for (const key of keys) {
      if (all[key]) filtered[key] = all[key];
    }
    return filtered;
  };

  const scrollToFormTop = () => {
    stepContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const goNext = () => {
    const stepErrors = validateStep(step, draft);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      scrollToFormTop();
      return;
    }
    setErrors({});
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    scrollToFormTop();
  };

  const goBack = () => {
    setErrors({});
    setStep((s) => Math.max(s - 1, 0));
    scrollToFormTop();
  };

  const gotoStep = (target: number) => {
    setErrors({});
    setStep(target);
    scrollToFormTop();
  };

  /** Navigates to the first step containing an error without discarding the messages. */
  const jumpToFirstErrorStep = (all: Record<string, string>) => {
    const firstBadStep = Object.keys(STEP_FIELDS).find((k) =>
      STEP_FIELDS[Number(k)].some((field) => all[field])
    );
    if (firstBadStep !== undefined && Number(firstBadStep) !== step) {
      setStep(Number(firstBadStep));
    }
    setErrors(all);
    scrollToFormTop();
  };

  const handleSubmit = async () => {
    const { valid, errors: all } = validateCustomOrderPayload(toPayload(draft));
    if (!valid) {
      jumpToFirstErrorStep(all);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitCustomOrder(toPayload(draft), submissionIdRef.current);
      onSubmitted(result);
    } catch (err: any) {
      if (err instanceof CustomOrderValidationError) {
        setStep(0);
        setErrors(err.errors);
        scrollToFormTop();
      } else {
        setSubmitError(err?.message || 'We could not submit your request right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const err = (key: string) => errors[key];
  const progressPercent = ((step + 1) / STEPS.length) * 100;

  return (
    <section
      id="custom-order-form"
      ref={stepContainerRef}
      className="scroll-mt-24 px-5 py-16 sm:py-20"
    >
      <div className="mx-auto w-full max-w-4xl">
        {/* Progress indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between gap-2">
            {STEPS.map((s, i) => {
              const isDone = i < step;
              const isActive = i === step;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => i <= step && gotoStep(i)}
                  disabled={i > step}
                  className="flex flex-1 flex-col items-center gap-2 disabled:cursor-default"
                >
                  <span
                    className={[
                      'flex h-9 w-9 items-center justify-center rounded-full border-2 font-ui text-sm font-bold transition-colors',
                      isDone
                        ? 'border-[#811B2B] bg-[#811B2B] text-[#FFFEF8]'
                        : isActive
                          ? 'border-[#811B2B] bg-[#FFF5CC] text-[#811B2B] shadow-[3px_3px_0_0_#811B2B]'
                          : 'border-[#811B2B]/30 bg-[#FFFEF8] text-[#2D2424]/50',
                    ].join(' ')}
                  >
                    {isDone ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
                  </span>
                  <span
                    className={[
                      'text-center font-ui text-[11px] font-semibold uppercase tracking-wide sm:text-xs',
                      isActive ? 'text-[#811B2B]' : 'text-[#2D2424]/50',
                    ].join(' ')}
                  >
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#EDE1D2]" aria-hidden>
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F5D76E] via-[#C2532F] to-[#811B2B] transition-[width] duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-[28px] border-[3px] border-[#641623] bg-[#FFFEF8] px-5 py-8 shadow-[10px_10px_0_0_#641623] sm:px-8 sm:py-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {step === 0 && (
                <StepPanel
                  title="Tell Us What You're Imagining"
                  subtitle="A quick, simple form — share your idea in your own words and skip anything you're unsure about."
                >
                  {/* Field 1 — Share Your Inspiration */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <Label hint="Upload a photo, sketch, or inspiration image (JPG, PNG, or WEBP).">
                        Share Your Inspiration
                      </Label>
                      {draft.referenceImages.length === 0 && (
                        <button
                          type="button"
                          onClick={() => document.getElementById('colourDescription')?.focus()}
                          className="text-xs font-ui font-semibold text-[#811B2B]/75 hover:text-[#811B2B] underline-offset-2 hover:underline shrink-0 cursor-pointer"
                        >
                          Skip
                        </button>
                      )}
                    </div>
                    <ImageUploader
                      images={draft.referenceImages}
                      onChange={(images) => update('referenceImages', images)}
                      onUploadingChange={setIsUploading}
                    />
                  </div>

                  {/* Field 2 — Preferred Colour */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="colourDescription" hint="Optional — describe one or more colours in plain words.">
                        Preferred Colour
                      </Label>
                      {draft.colourDescription && (
                        <button
                          type="button"
                          onClick={() => update('colourDescription', '')}
                          className="text-xs font-ui font-semibold text-[#811B2B]/75 hover:text-[#811B2B] shrink-0 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      id="colourDescription"
                      type="text"
                      value={draft.colourDescription}
                      maxLength={300}
                      placeholder="Tell us which colours you would like..."
                      onChange={(e) => update('colourDescription', e.target.value)}
                      className="mt-2 w-full rounded-2xl border-2 border-[#811B2B]/25 bg-[#FFFEF8] px-4 py-3 font-ui text-sm text-[#2D2424] outline-none transition placeholder:text-[#2D2424]/35 focus:border-[#811B2B] focus:ring-4 focus:ring-[#811B2B]/15"
                    />
                    <p className="mt-1.5 text-xs text-[#2D2424]/55">
                      Example: Pastel pink, white and a little lavender.
                    </p>
                  </div>

                  {/* Field 3 — Size (Small, Medium, Big) */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Label>What Size Would You Like?</Label>
                      {draft.preferredSize && (
                        <button
                          type="button"
                          onClick={() => update('preferredSize', '')}
                          className="text-xs font-ui font-semibold text-[#811B2B]/75 hover:text-[#811B2B] shrink-0 cursor-pointer"
                        >
                          Skip
                        </button>
                      )}
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-3">
                      {SIZE_OPTIONS.map((opt) => {
                        const selected = draft.preferredSize === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => update('preferredSize', selected ? '' : opt.value)}
                            className={[
                              'rounded-2xl border-2 py-3.5 px-4 text-center font-ui text-sm font-bold transition-all cursor-pointer',
                              selected
                                ? 'border-[#811B2B] bg-[#FFF5CC] text-[#811B2B] shadow-[4px_4px_0_0_#811B2B]'
                                : 'border-[#811B2B]/25 bg-[#FFFEF8] text-[#2D2424] hover:-translate-y-[1px] hover:border-[#811B2B]/60',
                            ].join(' ')}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    <FieldError message={err('preferredSize')} />
                  </div>

                  {/* Field 4 — Extra Description */}
                  <TextArea
                    id="productDescription"
                    label="Tell Us More About Your Idea"
                    hint="Optional — anything else that helps us understand what you'd like."
                    value={draft.productDescription}
                    onChange={(v) => update('productDescription', v)}
                    placeholder="Describe what you want us to create..."
                    error={err('productDescription')}
                    maxLength={MAX_DESCRIPTION_LENGTH}
                    rows={4}
                  />

                  {/* Field 5 — Budget (Exact 5 Ranges) */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Label>What&apos;s Your Budget?</Label>
                      {draft.budgetRange && (
                        <button
                          type="button"
                          onClick={() => update('budgetRange', '')}
                          className="text-xs font-ui font-semibold text-[#811B2B]/75 hover:text-[#811B2B] shrink-0 cursor-pointer"
                        >
                          Skip
                        </button>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {BUDGET_RANGES.map((opt) => (
                        <Chip
                          key={opt.value}
                          label={opt.label}
                          tone="budget"
                          selected={draft.budgetRange === opt.value}
                          onClick={() =>
                            update('budgetRange', draft.budgetRange === opt.value ? '' : opt.value)
                          }
                        />
                      ))}
                    </div>
                    <FieldError message={err('budgetRange')} />
                    <p className="mt-2 rounded-xl bg-[#D9EEF5]/70 px-4 py-2 text-xs leading-relaxed text-[#2D2424]/75">
                      Your selected range helps us understand your preference — it isn&apos;t an automatic final quotation.
                    </p>
                  </div>

                  {/* Field 6 — Required Date */}
                  <div className="max-w-xs">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="requiredByDate" hint="Optional — skip if you have no fixed deadline.">
                        When Do You Need It?
                      </Label>
                      {draft.requiredByDate && (
                        <button
                          type="button"
                          onClick={() => update('requiredByDate', '')}
                          className="text-xs font-ui font-semibold text-[#811B2B]/75 hover:text-[#811B2B] shrink-0 cursor-pointer"
                        >
                          Skip
                        </button>
                      )}
                    </div>
                    <input
                      id="requiredByDate"
                      type="date"
                      min={new Date().toISOString().slice(0, 10)}
                      value={draft.requiredByDate}
                      aria-invalid={Boolean(err('requiredByDate'))}
                      onChange={(e) => update('requiredByDate', e.target.value)}
                      className={[
                        'mt-2 w-full rounded-2xl border-2 bg-[#FFFEF8] px-4 py-3 font-ui text-sm text-[#2D2424] outline-none transition focus:ring-4 focus:ring-[#811B2B]/15',
                        err('requiredByDate')
                          ? 'border-[#D2312B]'
                          : 'border-[#811B2B]/25 focus:border-[#811B2B]',
                      ].join(' ')}
                    />
                    <FieldError message={err('requiredByDate')} />
                  </div>

                  {/* Field 7 — Preferred Material */}
                  <TextInput
                    id="preferredMaterial"
                    label="Preferred Material"
                    hint="Optional"
                    value={draft.preferredMaterial}
                    onChange={(v) => update('preferredMaterial', v)}
                    placeholder="Any preferred yarn or material?"
                    maxLength={200}
                  />

                  {/* Field 8 — Quantity Stepper (min 1, default 1) */}
                  <div>
                    <Label htmlFor="quantity" hint={`Between 1 and ${MAX_QUANTITY}.`}>
                      How Many Would You Like?
                    </Label>
                    <div className="mt-2 inline-flex items-center rounded-2xl border-2 border-[#811B2B]/25 bg-[#FFFEF8] overflow-hidden">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => update('quantity', Math.max(1, draft.quantity - 1))}
                        disabled={draft.quantity <= 1}
                        className="w-11 h-11 flex items-center justify-center text-[#641623] hover:bg-[#FFF5CC] disabled:opacity-40 cursor-pointer transition-colors"
                      >
                        <Minus className="w-4 h-4" strokeWidth={2.6} />
                      </button>
                      <input
                        id="quantity"
                        type="number"
                        min={1}
                        max={MAX_QUANTITY}
                        value={draft.quantity}
                        aria-invalid={Boolean(err('quantity'))}
                        onChange={(e) =>
                          update(
                            'quantity',
                            Math.max(1, Math.min(MAX_QUANTITY, Math.floor(Number(e.target.value) || 1)))
                          )
                        }
                        className="w-16 h-11 text-center font-ui text-sm font-bold text-[#2D2424] bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => update('quantity', Math.min(MAX_QUANTITY, draft.quantity + 1))}
                        disabled={draft.quantity >= MAX_QUANTITY}
                        className="w-11 h-11 flex items-center justify-center text-[#641623] hover:bg-[#FFF5CC] disabled:opacity-40 cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" strokeWidth={2.6} />
                      </button>
                    </div>
                    <FieldError message={err('quantity')} />
                  </div>

                  {/* Field 9 — Additional Personalisation */}
                  <TextInput
                    id="personalisation"
                    label="Any Personal Touch?"
                    hint="Optional"
                    value={draft.personalisation}
                    onChange={(v) => update('personalisation', v)}
                    placeholder="Name, initials, message or anything special..."
                    maxLength={400}
                  />
                </StepPanel>
              )}

              {step === 1 && (
                <StepPanel
                  title="Where Can We Reach You?"
                  subtitle="We'll contact you to discuss your idea, clarify requirements and share a quotation."
                >
                  <div className="grid gap-5 sm:grid-cols-2">
                    <TextInput
                      id="customer-name"
                      label="Full Name"
                      required
                      value={draft.customer.name}
                      onChange={(v) => updateCustomer('name', v)}
                      error={err('customer.name')}
                      maxLength={120}
                    />
                    <TextInput
                      id="customer-email"
                      label="Email Address"
                      required
                      type="email"
                      value={draft.customer.email}
                      onChange={(v) => updateCustomer('email', v)}
                      error={err('customer.email')}
                      maxLength={160}
                    />
                    <TextInput
                      id="customer-phone"
                      label="Mobile Number"
                      required
                      type="tel"
                      inputMode="numeric"
                      hint="Indian mobile numbers with +91 are supported."
                      value={draft.customer.phone}
                      onChange={(v) => updateCustomer('phone', v)}
                      error={err('customer.phone')}
                      maxLength={16}
                    />
                    <TextInput
                      id="customer-city"
                      label="City"
                      required
                      value={draft.customer.city}
                      onChange={(v) => updateCustomer('city', v)}
                      error={err('customer.city')}
                      maxLength={80}
                    />
                    <TextInput
                      id="customer-state"
                      label="State"
                      required
                      value={draft.customer.state}
                      onChange={(v) => updateCustomer('state', v)}
                      error={err('customer.state')}
                      maxLength={80}
                    />
                    <TextInput
                      id="customer-pin"
                      label="PIN Code"
                      required
                      inputMode="numeric"
                      value={draft.customer.pinCode}
                      onChange={(v) => updateCustomer('pinCode', v.replace(/\D/g, '').slice(0, 6))}
                      error={err('customer.pinCode')}
                      maxLength={6}
                    />
                  </div>

                  <TextInput
                    id="customer-contact-preference"
                    label="Additional contact preference or WhatsApp availability"
                    hint="Optional"
                    value={draft.customer.contactPreference}
                    onChange={(v) => updateCustomer('contactPreference', v)}
                    placeholder="Example: Please message me on WhatsApp after 6 PM."
                    maxLength={200}
                  />

                  {/* Summary */}
                  <div className="rounded-[22px] border-[3px] border-dashed border-[#811B2B]/40 bg-[#FFF5CC]/40 p-5">
                    <p className="flex items-center gap-2 font-heading-playful text-lg font-bold text-[#2D2424]">
                      <Sparkles className="h-5 w-5 text-[#811B2B]" strokeWidth={2.4} />
                      Your request summary
                    </p>

                    {draft.referenceImages.length > 0 && (
                      <div className="mt-4">
                        <p className="font-ui text-xs font-semibold uppercase tracking-wide text-[#2D2424]/60">
                          Reference images
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {draft.referenceImages.map((img) => (
                            <img
                              key={img.url}
                              src={img.url}
                              alt={img.name}
                              className="h-16 w-16 rounded-xl border-2 border-[#641623]/70 object-cover"
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                      {[
                        { label: 'Preferred colour', value: draft.colourDescription, target: 0 },
                        { label: 'Size', value: draft.preferredSize, target: 0 },
                        { label: 'Budget', value: draft.budgetRange, target: 0 },
                        { label: 'Required date', value: draft.requiredByDate, target: 0 },
                        { label: 'Preferred material', value: draft.preferredMaterial, target: 0 },
                        { label: 'Quantity', value: String(draft.quantity), target: 0 },
                        { label: 'Personal touch', value: draft.personalisation, target: 0 },
                      ]
                        .filter((row) => row.value && String(row.value).trim().length > 0)
                        .map((row) => (
                          <div
                            key={row.label}
                            className="flex items-start justify-between gap-3 rounded-xl bg-[#FFFEF8] px-3 py-2 text-sm"
                          >
                            <div>
                              <dt className="font-ui text-[11px] font-semibold uppercase tracking-wide text-[#2D2424]/55">
                                {row.label}
                              </dt>
                              <dd className="text-[#2D2424]">{row.value}</dd>
                            </div>
                            <button
                              type="button"
                              onClick={() => gotoStep(row.target)}
                              className="shrink-0 font-ui text-[11px] font-semibold text-[#811B2B] underline-offset-2 hover:underline"
                            >
                              Edit
                            </button>
                          </div>
                        ))}
                    </dl>

                    <div className="mt-4 rounded-xl bg-[#FFFEF8] px-3 py-3">
                      <p className="font-ui text-[11px] font-semibold uppercase tracking-wide text-[#2D2424]/55">
                        Description
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-[#2D2424]/85">
                        {draft.productDescription || '—'}
                      </p>
                    </div>

                    <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                      {[
                        { label: 'Name', value: draft.customer.name, target: 1 },
                        { label: 'Email', value: draft.customer.email, target: 1 },
                        { label: 'Mobile', value: draft.customer.phone, target: 1 },
                        { label: 'City', value: draft.customer.city, target: 1 },
                        { label: 'State', value: draft.customer.state, target: 1 },
                        { label: 'PIN', value: draft.customer.pinCode, target: 1 },
                      ]
                        .filter((row) => row.value)
                        .map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between gap-2 rounded-xl bg-[#D9EEF5]/50 px-3 py-2"
                          >
                            <span className="text-[#2D2424]">
                              <span className="font-semibold">{row.label}:</span> {row.value}
                            </span>
                            <button
                              type="button"
                              onClick={() => gotoStep(row.target)}
                              className="shrink-0 font-ui text-[11px] font-semibold text-[#811B2B] underline-offset-2 hover:underline"
                            >
                              Edit
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* Consent */}
                  <div>
                    <label className="flex items-start gap-3 rounded-2xl border-2 border-[#811B2B]/25 bg-[#FFFEF8] px-4 py-3">
                      <input
                        type="checkbox"
                        checked={draft.consent}
                        onChange={(e) => update('consent', e.target.checked)}
                        className="mt-0.5 h-5 w-5 shrink-0 accent-[#811B2B]"
                      />
                      <span className="font-ui text-sm text-[#2D2424]/85">
                        I agree that Knotsnco may contact me regarding this custom order request. See our{' '}
                        <a href="#privacy" className="font-semibold text-[#811B2B] underline-offset-2 hover:underline">
                          privacy policy
                        </a>
                        .
                      </span>
                    </label>
                    <FieldError message={err('consent')} />
                  </div>

                  {submitError && (
                    <div className="space-y-2 rounded-2xl border border-[#D2312B]/40 bg-[#F8D9D8] px-4 py-3 text-sm text-[#811B2B]">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.6} />
                        <span>{submitError}</span>
                      </div>
                      <a
                        href={buildWhatsAppUrl(
                          `Hi Knotsnco! I want to share a custom order idea: ${draft.productDescription || draft.colourDescription || draft.preferredSize || 'Custom piece'}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#811B2B] px-3.5 py-1.5 text-xs font-bold text-[#FFFEF8]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" strokeWidth={2.6} />
                        Send via WhatsApp ({KNOTSNCO_WHATSAPP_DISPLAY})
                      </a>
                    </div>
                  )}
                </StepPanel>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Navigation */}
          <div className="mt-9 flex flex-col-reverse items-stretch gap-3 border-t-2 border-[#811B2B]/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={goBack}
              disabled={step === 0 || submitting}
              className="inline-flex items-center justify-center gap-2 rounded-full border-[3px] border-[#641623] bg-[#FFFEF8] px-6 py-3 font-ui text-sm font-semibold text-[#641623] transition-transform hover:-translate-y-[2px] active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2.8} />
              Back
            </button>

            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={goNext}
                disabled={isUploading}
                title={isUploading ? 'Please wait for your images to finish uploading.' : undefined}
                className="inline-flex items-center justify-center gap-2 rounded-full border-[3px] border-[#811B2B] bg-[#811B2B] px-7 py-3 font-ui text-sm font-semibold text-[#FFFEF8] shadow-[5px_5px_0_0_#641623] transition-transform hover:-translate-y-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_0_#641623] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue
                <ArrowRight className="h-4 w-4" strokeWidth={2.8} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || isUploading}
                className="inline-flex items-center justify-center gap-2 rounded-full border-[3px] border-[#811B2B] bg-[#811B2B] px-7 py-3 font-ui text-sm font-semibold text-[#FFFEF8] shadow-[5px_5px_0_0_#641623] transition-transform hover:-translate-y-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_0_#641623] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.8} />
                    Submitting…
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" strokeWidth={2.6} />
                    Submit Custom Order Request
                  </>
                )}
              </button>
            )}
          </div>

          <p className="mt-4 text-center text-xs text-[#2D2424]/55">
            <PartyPopper className="mr-1 inline h-3.5 w-3.5 text-[#811B2B]" strokeWidth={2.4} />
            Sent directly by email to {KNOTSNCO_EMAIL} (nothing stored). No payment is taken now.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-[#641623]/15 bg-[#FBF8CF]/75 px-4 py-3 text-xs text-[#641623]">
            <span className="font-semibold">Need help or have other custom details?</span>
            <a
              href={buildWhatsAppUrl(
                "Hi Knotsnco team! I have a custom order inquiry and would like to share more details."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#811B2B] px-3.5 py-1.5 font-ui font-bold text-[#FFFEF8] transition-transform hover:-translate-y-[1px]"
            >
              <MessageCircle className="h-3.5 w-3.5" strokeWidth={2.6} />
              <span>WhatsApp Inquiry: {KNOTSNCO_WHATSAPP_DISPLAY}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CustomOrderForm;
