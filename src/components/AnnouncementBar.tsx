import React from 'react';
import { BadgePercent, Truck } from 'lucide-react';

export const AnnouncementBar: React.FC = () => {
  return (
    <div className="w-full bg-[#64011E] text-white py-2 px-3 sm:px-4 flex items-center justify-center gap-2 sm:gap-2.5 text-[11px] sm:text-sm font-['Fredoka'] font-medium tracking-wide selection:bg-white selection:text-[#64011E] z-20 relative">
      <Truck
        aria-hidden="true"
        strokeWidth={2.2}
        className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FBF8CF] flex-shrink-0"
      />

      <span className="font-semibold text-center tracking-wide whitespace-nowrap">
        <span className="font-script text-[1.2em] sm:text-[1.25em] font-normal text-[#FBF8CF] pr-0.5 inline-block -rotate-1">
          free delivery
        </span>{' '}
        on orders ₹999+ • up to 20% off
      </span>

      <BadgePercent
        aria-hidden="true"
        strokeWidth={2.2}
        className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FBF8CF] flex-shrink-0"
      />
    </div>
  );
};
