import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Flower,
  Flower2,
  Gift,
  Home,
  KeyRound,
  Loader2,
  MessageCircle,
  Package,
  PartyPopper,
  Scissors,
  Send,
  ShoppingBag,
  Sparkles,
  Wand2,
  AlertCircle,
} from 'lucide-react';
import {
  KNOTSNCO_EMAIL,
  KNOTSNCO_WHATSAPP_DISPLAY,
  buildWhatsAppUrl,
} from '../../../shared/contact';
import {
  BUDGET_RANGES,
  COLOUR_OPTIONS,
  MAX_DESCRIPTION_LENGTH,
  MAX_QUANTITY,
  MIN_DESCRIPTION_LENGTH,
  OCCASION_OPTIONS,
  PRODUCT_CATEGORIES,
  RECIPIENT_OPTIONS,
  SIZE_OPTIONS,
  STYLE_OPTIONS,
  TIMELINE_OPTIONS,
  validateCustomOrderPayload,
  type CustomOrderImageRef,
  type CustomOrderPayload,
} from '../../../shared/customOrders';
import { CustomOrderValidationError, submitCustomOrder, type SubmitResult } from '../../lib/customOrdersApi';
import { ImageUploader } from './ImageUploader';

interface CustomOrderFormProps {
  onSubmitted: (result: SubmitResult) => void;
}

interface DraftMeasurements {
  unit: 'cm' | 'in';
  height: string;
  width: string;
  depth: string;
}

interface Draft {
  productCategory: string;
  customCategory: string;
  productDescription: string;
  referenceImages: CustomOrderImageRef[];
  referenceNote: string;
  recipient: string;
  occasion: string;
  occasionDate: string;
  personalisation: string;
  preferredSize: string;
  measurements: DraftMeasurements;
  quantity: number;
  quantityNotes: string;
  colours: string[];
  colourDescription: string;
  preferredStyle: string;
  budgetRange: string;
  requiredBy: string;
  requiredByDate: string;
  additionalRequirements: string;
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

const DRAFT_KEY = 'knotsnco:custom-order:draft:v1';
const SUBMISSION_KEY = 'knotsnco:custom-order:submission-id:v1';

const createEmptyDraft = (): Draft => ({
  productCategory: '',
  customCategory: '',
  productDescription: '',
  referenceImages: [],
  referenceNote: '',
  recipient: '',
  occasion: '',
  occasionDate: '',
  personalisation: '',
  preferredSize: '',
  measurements: { unit: 'cm', height: '', width: '', depth: '' },
  quantity: 1,
  quantityNotes: '',
  colours: [],
  colourDescription: '',
  preferredStyle: '',
  budgetRange: '',
  requiredBy: '',
  requiredByDate: '',
  additionalRequirements: '',
  customer: { name: '', email: '', phone: '', city: '', state: '', pinCode: '', contactPreference: '' },
  consent: false,
});

const STEPS = [
  { id: 'inspiration', label: 'Inspiration' },
  { id: 'idea', label: 'Your Idea' },
  { id: 'details', label: 'Details' },
  { id: 'contact', label: 'Contact & Review' },
] as const;

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  'Crochet Bouquet': Flower2,
  'Custom Plushie / Amigurumi': Sparkles,
  'Crochet Flowers': Flower,
  'Keychain or Bag Charm': KeyRound,
  'Customised Bag': ShoppingBag,
  'Flower Pot': Package,
  'Home Décor': Home,
  'Crochet Accessories': Scissors,
  'Personalised Gift': Gift,
  'Something Else': Wand2,
};

const STEP_FIELDS: Record<number, string[]> = {
  0: ['referenceImages'],
  1: ['productCategory', 'customCategory', 'productDescription', 'recipient', 'occasion', 'occasionDate'],
  2: ['preferredSize', 'quantity', 'colours', 'preferredStyle', 'budgetRange', 'requiredBy', 'requiredByDate'],
  3: [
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
    productCategory: d.productCategory,
    customCategory: d.productCategory === 'Something Else' ? d.customCategory : undefined,
    productDescription: d.productDescription,
    referenceImages: d.referenceImages,
    referenceNote: d.referenceNote || undefined,
    recipient: d.recipient || undefined,
    occasion: d.occasion || undefined,
    occasionDate: d.occasion ? d.occasionDate || undefined : undefined,
    personalisation: d.personalisation || undefined,
    preferredSize: d.preferredSize,
    measurements: d.preferredSize === 'Custom Size' ? d.measurements : null,
    quantity: d.quantity,
    quantityNotes: d.quantityNotes || undefined,
    colours: d.colours,
    colourDescription: d.colourDescription || undefined,
    preferredStyle: d.preferredStyle,
    budgetRange: d.budgetRange,
    requiredBy: d.requiredBy,
    requiredByDate: d.requiredBy === 'Specific Date' ? d.requiredByDate || undefined : undefined,
    additionalRequirements: d.additionalRequirements || undefined,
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
                  title="Show Us What You're Imagining"
                  subtitle="Have a reference photo, Pinterest inspiration, a sketch or something you've seen somewhere? Upload it here. It helps us understand your idea."
                >
                  <ImageUploader
                    images={draft.referenceImages}
                    onChange={(images) => update('referenceImages', images)}
                    onUploadingChange={setIsUploading}
                  />
                  <TextArea
                    id="referenceNote"
                    label="Anything specific we should notice in these images?"
                    value={draft.referenceNote}
                    onChange={(v) => update('referenceNote', v)}
                    placeholder="Example: I love the colours, but I want a smaller version..."
                    maxLength={600}
                    rows={3}
                  />
                </StepPanel>
              )}

              {step === 1 && (
                <StepPanel
                  title="Tell Us What You Have in Mind"
                  subtitle="Every little detail helps us understand what you want us to create."
                >
                  {/* Q1 category grid */}
                  <div>
                    <Label required>What would you like us to make?</Label>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                      {PRODUCT_CATEGORIES.map((opt) => {
                        const Icon = CATEGORY_ICONS[opt.value] || Sparkles;
                        const selected = draft.productCategory === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => update('productCategory', opt.value)}
                            aria-pressed={selected}
                            className={[
                              'flex flex-col items-center gap-2 rounded-2xl border-2 px-3 py-4 text-center transition-all duration-150',
                              selected
                                ? 'border-[#811B2B] bg-[#FFF5CC] shadow-[4px_4px_0_0_#811B2B]'
                                : 'border-[#811B2B]/25 bg-[#FFFEF8] hover:-translate-y-[2px] hover:border-[#811B2B]/60',
                            ].join(' ')}
                          >
                            <Icon className="h-6 w-6 text-[#811B2B]" strokeWidth={2.2} />
                            <span className="font-ui text-xs font-semibold leading-tight text-[#2D2424]">
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <FieldError message={err('productCategory')} />
                  </div>

                  {draft.productCategory === 'Something Else' && (
                    <TextInput
                      id="customCategory"
                      label="Tell us what you would like us to create."
                      required
                      value={draft.customCategory}
                      onChange={(v) => update('customCategory', v)}
                      placeholder="Example: A crochet hanging for my nursery wall"
                      error={err('customCategory')}
                      maxLength={160}
                    />
                  )}

                  {/* Q2 description */}
                  <TextArea
                    id="productDescription"
                    label="What exactly would you like us to make?"
                    required
                    hint={`Please share at least ${MIN_DESCRIPTION_LENGTH} characters.`}
                    value={draft.productDescription}
                    onChange={(v) => update('productDescription', v)}
                    placeholder="Describe your idea in your own words. For example, I want a crochet bouquet with five pink roses, two white daisies and a personalised ribbon..."
                    error={err('productDescription')}
                    maxLength={MAX_DESCRIPTION_LENGTH}
                    rows={6}
                  />

                  <div className="grid gap-5 sm:grid-cols-2">
                    <SelectField
                      id="recipient"
                      label="Who is this custom creation for?"
                      value={draft.recipient}
                      onChange={(v) => update('recipient', v)}
                      options={RECIPIENT_OPTIONS}
                      placeholder="Select (optional)"
                      error={err('recipient')}
                    />
                    <SelectField
                      id="occasion"
                      label="Is this for a special occasion?"
                      value={draft.occasion}
                      onChange={(v) => update('occasion', v)}
                      options={OCCASION_OPTIONS}
                      placeholder="Select (optional)"
                      error={err('occasion')}
                    />
                  </div>

                  {draft.occasion && (
                    <TextInput
                      id="occasionDate"
                      label="When is the occasion?"
                      type="date"
                      value={draft.occasionDate}
                      onChange={(v) => update('occasionDate', v)}
                      error={err('occasionDate')}
                    />
                  )}

                  <TextInput
                    id="personalisation"
                    label="Additional personalisation"
                    hint="Optional — a name, initials, date, message or any other personal touch."
                    value={draft.personalisation}
                    onChange={(v) => update('personalisation', v)}
                    placeholder="Example: Add the name 'Aarav' on the ribbon."
                    maxLength={400}
                  />
                </StepPanel>
              )}

              {step === 2 && (
                <StepPanel
                  title="Let's Get the Little Details Right"
                  subtitle="Tell us how you want your creation to look and what you're comfortable spending."
                >
                  {/* Size */}
                  <div>
                    <Label required>What size would you prefer?</Label>
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {SIZE_OPTIONS.map((opt) => (
                        <Chip
                          key={opt.value}
                          label={opt.label}
                          selected={draft.preferredSize === opt.value}
                          onClick={() => update('preferredSize', opt.value)}
                        />
                      ))}
                    </div>
                    <FieldError message={err('preferredSize')} />
                  </div>

                  {draft.preferredSize === 'Custom Size' && (
                    <div className="rounded-2xl border-2 border-dashed border-[#811B2B]/35 bg-[#FFF5CC]/50 p-4">
                      <p className="font-ui text-sm font-semibold text-[#2D2424]">
                        Approximate measurements
                      </p>
                      <p className="mt-0.5 text-xs text-[#2D2424]/60">
                        Rough numbers are perfectly fine — we'll confirm everything together.
                      </p>
                      <div className="mt-3 flex flex-wrap items-end gap-3">
                        {(['height', 'width', 'depth'] as const).map((dim) => (
                          <div key={dim} className="w-24">
                            <label
                              htmlFor={`measure-${dim}`}
                              className="block font-ui text-xs font-medium capitalize text-[#2D2424]/80"
                            >
                              {dim}
                            </label>
                            <input
                              id={`measure-${dim}`}
                              value={draft.measurements[dim]}
                              inputMode="decimal"
                              onChange={(e) =>
                                update('measurements', { ...draft.measurements, [dim]: e.target.value })
                              }
                              className="mt-1 w-full rounded-xl border-2 border-[#811B2B]/25 bg-[#FFFEF8] px-3 py-2 font-ui text-sm outline-none focus:border-[#811B2B]"
                            />
                          </div>
                        ))}
                        <div className="w-28">
                          <label
                            htmlFor="measure-unit"
                            className="block font-ui text-xs font-medium text-[#2D2424]/80"
                          >
                            Unit
                          </label>
                          <select
                            id="measure-unit"
                            value={draft.measurements.unit}
                            onChange={(e) =>
                              update('measurements', {
                                ...draft.measurements,
                                unit: e.target.value === 'in' ? 'in' : 'cm',
                              })
                            }
                            className="mt-1 w-full rounded-xl border-2 border-[#811B2B]/25 bg-[#FFFEF8] px-3 py-2 font-ui text-sm outline-none focus:border-[#811B2B]"
                          >
                            <option value="cm">cm</option>
                            <option value="in">inches</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Quantity */}
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="quantity" required hint={`Between 1 and ${MAX_QUANTITY}.`}>
                        How many would you like?
                      </Label>
                      <input
                        id="quantity"
                        type="number"
                        min={1}
                        max={MAX_QUANTITY}
                        value={draft.quantity}
                        aria-invalid={Boolean(err('quantity'))}
                        onChange={(e) => update('quantity', Math.max(1, Math.min(MAX_QUANTITY, Number(e.target.value) || 1)))}
                        className={[
                          'mt-2 w-full rounded-2xl border-2 bg-[#FFFEF8] px-4 py-3 font-ui text-sm outline-none focus:ring-4 focus:ring-[#811B2B]/15',
                          err('quantity') ? 'border-[#D2312B]' : 'border-[#811B2B]/25 focus:border-[#811B2B]',
                        ].join(' ')}
                      />
                      <FieldError message={err('quantity')} />
                    </div>
                  </div>

                  <TextArea
                    id="quantityNotes"
                    label="Different designs across your quantities?"
                    hint="Optional — tell us if each piece has different colours or personalisation."
                    value={draft.quantityNotes}
                    onChange={(v) => update('quantityNotes', v)}
                    maxLength={400}
                    rows={3}
                  />

                  {/* Colours */}
                  <div>
                    <Label hint="Select all that apply (optional).">Which colours would you prefer?</Label>
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {COLOUR_OPTIONS.map((colour) => {
                        const selected = draft.colours.includes(colour.value);
                        return (
                          <button
                            key={colour.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() =>
                              update(
                                'colours',
                                selected
                                  ? draft.colours.filter((c) => c !== colour.value)
                                  : [...draft.colours, colour.value]
                              )
                            }
                            className={[
                              'flex items-center gap-2 rounded-full border-2 px-3 py-1.5 font-ui text-xs font-medium transition',
                              selected
                                ? 'border-[#811B2B] bg-[#FFF5CC] shadow-[3px_3px_0_0_#811B2B]'
                                : 'border-[#811B2B]/25 bg-[#FFFEF8] hover:border-[#811B2B]/60',
                            ].join(' ')}
                          >
                            <span
                              className="h-4 w-4 rounded-full border border-[#2D2424]/25"
                              style={{ background: colour.hex }}
                            />
                            {colour.label}
                          </button>
                        );
                      })}
                    </div>
                    <FieldError message={err('colours')} />
                  </div>

                  <TextArea
                    id="colourDescription"
                    label="Describe your preferred colour combination"
                    value={draft.colourDescription}
                    onChange={(v) => update('colourDescription', v)}
                    maxLength={400}
                    rows={2}
                  />

                  {/* Style */}
                  <div>
                    <Label required>Preferred design or style</Label>
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {STYLE_OPTIONS.map((opt) => (
                        <Chip
                          key={opt.value}
                          label={opt.label}
                          selected={draft.preferredStyle === opt.value}
                          onClick={() => update('preferredStyle', opt.value)}
                        />
                      ))}
                    </div>
                    <FieldError message={err('preferredStyle')} />
                  </div>

                  {/* Budget */}
                  <div>
                    <Label required>What is your approximate budget?</Label>
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {BUDGET_RANGES.map((opt) => (
                        <Chip
                          key={opt.value}
                          label={opt.label}
                          tone="budget"
                          selected={draft.budgetRange === opt.value}
                          onClick={() => update('budgetRange', opt.value)}
                        />
                      ))}
                    </div>
                    <FieldError message={err('budgetRange')} />
                    <p className="mt-2 rounded-xl bg-[#D9EEF5]/70 px-4 py-2.5 text-xs leading-relaxed text-[#2D2424]/75">
                      Your budget helps us understand your expectations. Final pricing depends on the design,
                      materials, size and craftsmanship required.
                    </p>
                  </div>

                  {/* Timeline */}
                  <div>
                    <Label required>When do you need it?</Label>
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {TIMELINE_OPTIONS.map((opt) => (
                        <Chip
                          key={opt.value}
                          label={opt.label}
                          selected={draft.requiredBy === opt.value}
                          onClick={() => update('requiredBy', opt.value)}
                        />
                      ))}
                    </div>
                    <FieldError message={err('requiredBy')} />
                    {draft.requiredBy === 'Specific Date' && (
                      <div className="mt-3 max-w-xs">
                        <TextInput
                          id="requiredByDate"
                          label="Your required date"
                          type="date"
                          required
                          value={draft.requiredByDate}
                          onChange={(v) => update('requiredByDate', v)}
                          error={err('requiredByDate')}
                        />
                      </div>
                    )}
                    <p className="mt-2 rounded-xl bg-[#F8D9D8]/70 px-4 py-2.5 text-xs leading-relaxed text-[#2D2424]/75">
                      Custom crochet products are handmade, so production time depends on the complexity and
                      availability of materials. We will confirm the feasible timeline after reviewing your
                      request.
                    </p>
                  </div>

                  <TextArea
                    id="additionalRequirements"
                    label="Anything else we should know?"
                    hint="Optional"
                    value={draft.additionalRequirements}
                    onChange={(v) => update('additionalRequirements', v)}
                    maxLength={800}
                    rows={3}
                  />
                </StepPanel>
              )}

              {step === 3 && (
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
                        { label: 'Product type', value: draft.productCategory === 'Something Else' ? draft.customCategory : draft.productCategory, target: 1 },
                        { label: 'Quantity', value: String(draft.quantity), target: 2 },
                        { label: 'Preferred size', value: draft.preferredSize, target: 2 },
                        {
                          label: 'Measurements',
                          value:
                            draft.preferredSize === 'Custom Size'
                              ? [draft.measurements.height, draft.measurements.width, draft.measurements.depth]
                                  .filter(Boolean)
                                  .join(' × ') + (draft.measurements.unit === 'in' ? ' in' : ' cm')
                              : '',
                          target: 2,
                        },
                        { label: 'Colours', value: draft.colours.join(', '), target: 2 },
                        { label: 'Style', value: draft.preferredStyle, target: 2 },
                        { label: 'Budget', value: draft.budgetRange, target: 2 },
                        {
                          label: 'Required date',
                          value: draft.requiredBy === 'Specific Date' ? draft.requiredByDate : draft.requiredBy,
                          target: 2,
                        },
                        { label: 'Occasion', value: draft.occasion, target: 1 },
                        { label: 'Recipient', value: draft.recipient, target: 1 },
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
                        { label: 'Name', value: draft.customer.name, target: 3 },
                        { label: 'Email', value: draft.customer.email, target: 3 },
                        { label: 'Mobile', value: draft.customer.phone, target: 3 },
                        { label: 'City', value: draft.customer.city, target: 3 },
                        { label: 'State', value: draft.customer.state, target: 3 },
                        { label: 'PIN', value: draft.customer.pinCode, target: 3 },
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
                          `Hi Knotsnco! I want to share a custom order (${draft.customCategory || draft.productCategory || 'custom piece'}): ${draft.productDescription}`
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
