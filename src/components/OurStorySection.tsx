import React from 'react';

interface OurStorySectionProps {
  onStoryClick?: () => void;
}

interface StoryPhoto {
  webp: string;
  png: string;
  alt: string;
}

const STORY_PHOTOS: Record<string, StoryPhoto> = {
  craftBegins: {
    webp: '/stories/artisan-1-craft-begins.webp',
    png: '/stories/artisan-1-craft-begins.png',
    alt: 'Indian home artisan in denim apron crocheting crimson cotton yarn by a sunlit window',
  },
  handsMagic: {
    webp: '/stories/artisan-2-hands-magic.webp',
    png: '/stories/artisan-2-hands-magic.png',
    alt: 'Close-up of dadi hands with rings working colorful striped wool stitches',
  },
  creativeProcess: {
    webp: '/stories/artisan-3-creative-process.webp',
    png: '/stories/artisan-3-creative-process.png',
    alt: 'Home artisan hand-crocheting warm golden-orange yarn in a bright home studio',
  },
  communityFamily: {
    webp: '/stories/artisan-4-community-family.webp',
    png: '/stories/artisan-4-community-family.png',
    alt: 'Dadi hands crocheting vibrant handmade granny squares stitch by stitch',
  },
};

const StoryPhotoTile: React.FC<{
  photo: StoryPhoto;
  className?: string;
  imgClassName?: string;
}> = ({ photo, className = '', imgClassName = 'object-center' }) => (
  <div
    className={`overflow-hidden bg-[#F2EDE4] border border-[#641623]/8 ${className}`}
  >
    <picture className="block w-full h-full">
      <source srcSet={photo.webp} type="image/webp" />
      <img
        src={photo.png}
        alt={photo.alt}
        className={`w-full h-full object-cover ${imgClassName} select-none transition-transform duration-500 hover:scale-105`}
        loading="lazy"
        decoding="async"
      />
    </picture>
  </div>
);

export const OurStorySection: React.FC<OurStorySectionProps> = ({ onStoryClick }) => {
  return (
    <section id="section-story" className="w-full bg-[#FBF8CF] pt-4 sm:pt-6 pb-16 sm:pb-24 lg:pb-28 text-[#2D2424] overflow-hidden font-['Fredoka']">
      {/* 1. Golden Wavy Sine Divider at Top Transition from Bestsellers */}
      <div className="w-full overflow-hidden flex justify-center -mt-2 sm:-mt-4 mb-10 sm:mb-14 lg:mb-18" aria-hidden="true">
        <svg
          viewBox="0 0 1440 24"
          fill="none"
          preserveAspectRatio="none"
          className="w-full h-4 sm:h-5 text-[#F7BE44]"
        >
          <path
            d="M0 12 C 30 0, 60 24, 90 12 C 120 0, 150 24, 180 12 C 210 0, 240 24, 270 12 C 300 0, 330 24, 360 12 C 390 0, 420 24, 450 12 C 480 0, 510 24, 540 12 C 570 0, 600 24, 630 12 C 660 0, 690 24, 720 12 C 750 0, 780 24, 810 12 C 840 0, 870 24, 900 12 C 930 0, 960 24, 990 12 C 1020 0, 1050 24, 1080 12 C 1110 0, 1140 24, 1170 12 C 1200 0, 1230 24, 1260 12 C 1290 0, 1320 24, 1350 12 C 1380 0, 1410 24, 1440 12"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Full-Screen Section Coverage Container */}
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-10 lg:px-16 xl:px-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 xl:gap-18 items-center">
          {/* Left Column: Brand Heading, Smiling Dadi Portrait & Story */}
          <div className="lg:col-span-5 flex flex-col justify-start pt-2 lg:pt-4">
            {/* Headline in Dual-Font Pairing */}
            <h2 className="font-['Fredoka'] font-black text-3xl sm:text-4xl md:text-5xl lg:text-[48px] text-[#641623] leading-[1.15] tracking-tight mb-5 sm:mb-6">
              <span>Handmade,</span>
              <br />
              <span>by </span>
              <span className="font-script font-normal text-[1.18em] text-[#811B2B] inline-block -rotate-2 px-0.5">
                sweet
              </span>{' '}
              <span>dadis</span>
            </h2>

            {/* Candid Smiling Dadi Photo right after the heading */}
            <figure className="mb-5 sm:mb-6 w-full max-w-[400px] rounded-[22px] sm:rounded-[26px] bg-[#FFFDF8] p-2 sm:p-2.5 border border-[#641623]/12 shadow-[0_8px_24px_rgba(100,22,35,0.08)]">
              <div className="aspect-[4/3] w-full rounded-[16px] sm:rounded-[20px] overflow-hidden bg-[#F2EDE4]">
                <picture className="block w-full h-full">
                  <source srcSet="/stories/smiling-dadi.webp" type="image/webp" />
                  <img
                    src="/stories/smiling-dadi.jpg"
                    alt="Smiling Indian dadi holding a handmade crochet flower bouquet and soft yarn skeins at home"
                    className="w-full h-full object-cover object-[50%_18%] select-none transition-transform duration-500 hover:scale-[1.03]"
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
              </div>
              <figcaption className="pt-2 pb-0.5 px-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[#641623]/80 font-semibold">
                <span className="font-script font-normal text-[15px] sm:text-lg text-[#811B2B] whitespace-nowrap">
                  warm smiles in every stitch
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#641623]/60 font-bold flex-shrink-0 whitespace-nowrap">
                  Surat · Home Artisans
                </span>
              </figcaption>
            </figure>

            {/* Authentic Brand Story */}
            <div className="font-['Fredoka'] font-medium text-sm sm:text-[16.5px] leading-[1.65] text-[#2D2424]/85 max-w-[500px] space-y-3 mb-5 sm:mb-6">
              <p>
                It all began in 2019 with a 16-year-old and a big dream &mdash; to build something beautiful with crochet.
              </p>
              <p>
                What started as a love for yarn soon became something bigger. We met talented nanis, daadis and aunties who had incredible skills but few opportunities to showcase them.
              </p>
              <p>
                So, we brought our worlds together, creating opportunities for them to work from home, earn independently and turn their passion into something special.
              </p>
              <p>
                Today, we&apos;re a family of <strong className="font-bold text-[#641623]">200+ nanis, daadis, aunties and artisans</strong>, creating everything from colourful bouquets and plushies to bags and little handmade treasures.
              </p>
              <p>
                And we&apos;re just getting started.
              </p>
            </div>

            {/* Welcome Tagline with Dual Font Accent */}
            <div className="font-['Fredoka'] text-sm sm:text-[17px] leading-[1.5] text-[#641623] font-bold mb-6 sm:mb-7">
              <p>
                Welcome to Knots &amp; Co. &mdash;{' '}
                <span className="font-script font-normal text-[1.25em] text-[#811B2B]">
                  a little yarn, a lot of love.
                </span>{' '}
                ♡
              </p>
            </div>

            {/* Clean Outline Pill Button in Brand Theme */}
            <div>
              <button
                type="button"
                onClick={onStoryClick}
                className="inline-flex items-center justify-center min-w-[170px] sm:min-w-[220px] min-h-[44px] py-2.5 sm:py-3.5 px-6 sm:px-7 rounded-full border-[2.2px] border-[#641623] text-[#641623] font-['Fredoka'] font-bold text-sm sm:text-lg tracking-wide hover:bg-[#641623] hover:text-[#FBF8CF] transition-all duration-200 cursor-pointer text-center"
              >
                meet nani ♡
              </button>
            </div>
          </div>

          {/* Right Column (and stacked below copy on mobile): 4 Authentic /stories Photos */}
          <div className="lg:col-span-7 w-full flex justify-center lg:justify-end">
            <div className="grid grid-cols-12 gap-3 sm:gap-4 w-full max-w-[660px]">
              {/* Top Row: Two Balanced Artisan Portraits */}
              <StoryPhotoTile
                photo={STORY_PHOTOS.craftBegins}
                className="col-span-6 aspect-[4/4.3] rounded-[20px] sm:rounded-[26px] shadow-[0_6px_18px_rgba(100,22,35,0.07)]"
              />
              <StoryPhotoTile
                photo={STORY_PHOTOS.handsMagic}
                className="col-span-6 aspect-[4/4.3] rounded-[20px] sm:rounded-[26px] shadow-[0_6px_18px_rgba(100,22,35,0.07)]"
              />

              {/* Bottom Row: Hero Granny-Square Crochet Square + Vertical Capsule Stadium Pill */}
              <StoryPhotoTile
                photo={STORY_PHOTOS.communityFamily}
                className="col-span-7 aspect-square rounded-[22px] sm:rounded-[30px] shadow-[0_8px_24px_rgba(100,22,35,0.09)]"
              />
              <StoryPhotoTile
                photo={STORY_PHOTOS.creativeProcess}
                className="col-span-5 rounded-full shadow-[0_8px_24px_rgba(100,22,35,0.09)] h-full min-h-[180px]"
                imgClassName="object-[50%_28%]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
