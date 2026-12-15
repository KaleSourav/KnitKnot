import React from 'react';

interface Reason {
  number: string;
  title: string;
  description: string;
  accent: 'maroon' | 'red';
}

const REASONS: Reason[] = [
  {
    number: '01',
    title: '100% handmade with love',
    description:
      'Every single petal, plushie, and knot is patiently crocheted by hand — no factory machines, no shortcuts. Just genuine warmth in every stitch.',
    accent: 'maroon',
  },
  {
    number: '02',
    title: 'empowering 200+ daadis',
    description:
      'Your orders bring flexible, independent work to 200+ daadis and aunties across homes in India, giving their golden skills the pride they deserve.',
    accent: 'red',
  },
  {
    number: '03',
    title: 'blooms that never wilt',
    description:
      'Real flowers wither away in a few days. Our crochet treasures stay vibrant year after year — a forever keepsake of your sweetest moments.',
    accent: 'red',
  },
  {
    number: '04',
    title: 'thoughtful & custom gifting',
    description:
      'Packed like a parcel from home with custom handwritten note cards, lovely ribbon wraps, and bespoke colours for every celebration.',
    accent: 'maroon',
  },
];

const ReasonCard: React.FC<{ reason: Reason }> = ({ reason }) => (
  <article className="group relative cursor-pointer rounded-[20px] border-[3px] border-[#641623] bg-[#FFFDF3] px-5 py-5 shadow-[7px_7px_0_0_#641623] transition-all duration-300 ease-out lg:hover:-translate-x-[3px] lg:hover:-translate-y-[6px] lg:hover:rotate-[-1.2deg] lg:hover:shadow-[14px_14px_0_0_#641623]">
    <div className="flex items-start gap-3">
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-black shadow-[2px_2px_0_0_#641623] ${
          reason.accent === 'maroon'
            ? 'bg-[#641623] text-[#FBF3D6]'
            : 'bg-[#B11226] text-[#FFFDF3]'
        }`}
      >
        {reason.number}
      </span>
      <h3 className="font-heading-playful text-[clamp(1rem,1.45vw,1.7rem)] font-black uppercase leading-[1.03] tracking-[-0.01em] text-[#641623]">
        {reason.title}
      </h3>
    </div>
    <p className="mt-2.5 font-body text-[clamp(0.74rem,0.82vw,0.98rem)] font-medium leading-relaxed text-[#5A2A33]">
      {reason.description}
    </p>
  </article>
);

export const WhyChooseSection: React.FC = () => {
  return (
    <section
      aria-label="Why choose Knotsnco"
      className="relative w-full overflow-hidden bg-[#FBF3D6] font-body"
    >
      <h2 className="sr-only">Why choose Knotsnco</h2>

      {/* ---------- Desktop: full-bleed artwork with flanking 3D cards ---------- */}
      <div className="relative mx-auto hidden aspect-[1920/1250] w-full max-w-[1920px] lg:block">
        <picture aria-hidden="true" className="absolute inset-0 block h-full w-full">
          <source srcSet="/stories/why-choose-knotsnco.webp" type="image/webp" />
          <img
            src="/stories/why-choose-knotsnco.png"
            alt=""
            width={1920}
            height={1250}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover object-center"
          />
        </picture>

        <div className="absolute inset-0 flex items-stretch justify-between px-[3%] pb-[7%] pt-[15%]">
          <div className="flex w-[24%] min-w-[230px] flex-col justify-between gap-6">
            <ReasonCard reason={REASONS[0]} />
            <ReasonCard reason={REASONS[1]} />
          </div>
          <div className="flex-1" />
          <div className="flex w-[24%] min-w-[230px] flex-col justify-between gap-6">
            <ReasonCard reason={REASONS[2]} />
            <ReasonCard reason={REASONS[3]} />
          </div>
        </div>
      </div>

      {/* ---------- Mobile / tablet: artwork banner + stacked 3D cards ---------- */}
      <div className="lg:hidden">
        <picture className="block w-full">
          <source srcSet="/stories/why-choose-knotsnco.webp" type="image/webp" />
          <img
            src="/stories/why-choose-knotsnco.png"
            alt="Why choose Knotsnco — a hand-crocheted sunflower bouquet."
            width={1920}
            height={1250}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="block h-auto w-full"
          />
        </picture>
        <div className="mx-auto grid max-w-[560px] grid-cols-1 gap-5 px-5 pb-14 pt-8 sm:grid-cols-2">
          {REASONS.map((reason) => (
            <ReasonCard key={reason.number} reason={reason} />
          ))}
        </div>
      </div>
    </section>
  );
};
