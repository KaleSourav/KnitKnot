import React from 'react';
import { CrochetHeartIcon } from './ArtisanIcons';

interface OurStorySectionProps {
  onStoryClick?: () => void;
}

interface StoryPhoto {
  webp: string;
  png: string;
  alt: string;
}

const STORY_PHOTOS: StoryPhoto[] = [
  {
    webp: '/stories/artisan-2-hands-magic.webp',
    png: '/stories/artisan-2-hands-magic.png',
    alt: 'Close-up of dadi hands with rings working colorful striped wool stitches',
  },
  {
    webp: '/stories/artisan-1-craft-begins.webp',
    png: '/stories/artisan-1-craft-begins.png',
    alt: 'Indian home artisan in denim apron crocheting crimson cotton yarn by a sunlit window',
  },
];

const StoryPhotoTile: React.FC<{
  photo: StoryPhoto;
  className?: string;
  imgClassName?: string;
}> = ({ photo, className = '', imgClassName = 'object-center' }) => (
  <div
    className={`overflow-hidden bg-[#F2EDE4] border border-[#641623]/12 ${className}`}
  >
    <picture className="block w-full h-full">
      <source srcSet={photo.webp} type="image/webp" />
      <img
        src={photo.png}
        alt={photo.alt}
        className={`w-full h-full object-cover ${imgClassName} select-none transition-transform duration-500 hover:scale-[1.03]`}
        loading="lazy"
        decoding="async"
      />
    </picture>
  </div>
);

export const OurStorySection: React.FC<OurStorySectionProps> = ({ onStoryClick }) => {
  return (
    <section id="section-story" className="w-full bg-[#FBF8CF] pt-10 sm:pt-14 pb-16 sm:pb-24 lg:pb-28 text-[#2D2424] overflow-hidden font-['Fredoka']">
      {/* Full-Screen Section Coverage Container */}
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-10 lg:px-16 xl:px-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 xl:gap-18 items-center">
          {/* Left Column: Brand Heading, Illustrated Dadi Doodle & Story */}
          <div className="lg:col-span-5 flex flex-col justify-start pt-2 lg:pt-4">
            {/* Headline + Cute Crocheting Dadi Sticker Lockup */}
            <div className="flex items-center justify-between gap-3 sm:gap-5 max-w-[490px] mb-5 sm:mb-7">
              <h2 className="font-['Fredoka'] font-black text-[28px] sm:text-4xl md:text-5xl lg:text-[48px] text-[#641623] leading-[1.15] tracking-tight">
                <span>Handmade,</span>
                <br />
                <span>by </span>
                <span className="font-script font-normal text-[1.18em] text-[#811B2B] inline-block -rotate-2 px-0.5">
                  sweet
                </span>{' '}
                <span>dadis</span>
              </h2>

              {/* Illustrated Smiling Dadi Crocheting Doodle right after the heading */}
              <div className="relative flex-shrink-0 pr-2 sm:pr-3">
                <picture className="block">
                  <source srcSet="/stories/dadi-doodle.webp" type="image/webp" />
                  <img
                    src="/stories/dadi-doodle.png"
                    alt="Illustrated smiling dadi crocheting with a ball of yarn"
                    className="h-32 sm:h-40 lg:h-44 w-auto object-contain select-none drop-shadow-[0_6px_14px_rgba(100,22,35,0.12)] transition-transform duration-300 hover:scale-[1.04]"
                    loading="eager"
                    decoding="async"
                  />
                </picture>
              </div>
            </div>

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
            <div className="font-['Fredoka'] text-sm sm:text-[17px] leading-[1.55] text-[#641623] font-bold mb-6 sm:mb-7 max-w-[500px]">
              <p>
                <span>welcome to knotsnco &mdash; </span>
                <span className="font-script font-normal text-[1.22em] text-[#811B2B]">
                  where every product has a story behind it
                </span>
                <CrochetHeartIcon className="w-4 h-4 text-[#811B2B] inline-block align-middle ml-1.5 -mt-0.5" />
              </p>
            </div>

            {/* Clean Outline Pill Button in Brand Theme */}
            <div>
              <button
                type="button"
                onClick={onStoryClick}
                className="group inline-flex items-center justify-center gap-2.5 min-w-[220px] sm:min-w-[260px] min-h-[46px] py-3 sm:py-3.5 px-6 sm:px-7 rounded-full border-[2.2px] border-[#641623] text-[#641623] font-['Fredoka'] font-bold text-sm sm:text-lg tracking-wide hover:bg-[#641623] hover:text-[#FBF8CF] transition-all duration-200 cursor-pointer text-center"
              >
                <span>know more about dadi</span>
                <span
                  className="text-base sm:text-lg transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                >
                  &rarr;
                </span>
              </button>
            </div>
          </div>

          {/* Right Column (and stacked below copy on mobile): 2 High-Impact Editorial Artisan Photos */}
          <div className="lg:col-span-7 w-full flex justify-center lg:justify-end">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 lg:gap-6 items-start w-full max-w-[680px]">
              <StoryPhotoTile
                photo={STORY_PHOTOS[0]}
                className="aspect-[16/10] sm:aspect-[3/4] rounded-[24px] sm:rounded-[30px] shadow-[0_14px_34px_rgba(100,22,35,0.1)]"
              />
              <StoryPhotoTile
                photo={STORY_PHOTOS[1]}
                className="aspect-[16/10] sm:aspect-[3/4] sm:mt-8 rounded-[24px] sm:rounded-[30px] shadow-[0_14px_34px_rgba(100,22,35,0.1)]"
                imgClassName="object-[50%_40%]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
