import turnaroundSheet from '../assets/turnaround_colored.png';

export type MascotView = 'front' | 'right' | 'back' | 'left' | 'top' | 'bottom';

/**
 * Exact viewBox crops isolating each individual official Knotsnco mascot pose
 * from the 1536x1024 turnaround sheet without any text labels or neighboring poses.
 */
const VIEW_BOXES: Record<MascotView, string> = {
  front: '48 28 402 482',
  right: '454 28 326 482',
  back: '804 28 312 482',
  left: '1138 28 342 482',
  top: '308 614 368 296',
  bottom: '822 618 374 292',
};

interface MascotPortraitProps {
  view?: MascotView;
  alt?: string;
  className?: string;
}

export function MascotPortrait({
  view = 'front',
  alt = 'Official Knotsnco mascot',
  className = 'w-full h-full',
}: MascotPortraitProps) {
  return (
    <svg
      viewBox={VIEW_BOXES[view]}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={alt}
      className={className}
    >
      <image href={turnaroundSheet} width="1536" height="1024" />
    </svg>
  );
}
