// components/consumer/booking/GuestIcons.tsx
//
// Hand-drawn stroke icons for the guest booking flow and the website-widget
// chooser. No icon library (brand rule): every glyph is a plain inline SVG,
// stroke only, round caps, drawn on a 24px grid. All are decorative
// (aria-hidden); the buttons around them carry the text.

import type { SVGProps } from 'react';

type IconProps = { size?: number } & Omit<SVGProps<SVGSVGElement>, 'width' | 'height'>;

function Svg({ size = 20, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function ArrowRightIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.5 12.2c4.6-.3 9.6-.2 14.6 0" />
      <path d="M13.6 6.4c2 2 3.9 3.8 5.6 5.8-1.8 1.9-3.6 3.7-5.6 5.6" />
    </Svg>
  );
}

export function ChevronLeftIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M14.8 5.6c-2.3 2.2-4.4 4.3-6.3 6.5 2 2.1 4 4.2 6.3 6.3" />
    </Svg>
  );
}

export function ChevronRightIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M9.2 5.6c2.3 2.2 4.4 4.3 6.3 6.5-2 2.1-4 4.2-6.3 6.3" />
    </Svg>
  );
}

export function CalendarIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5.2 5.6h13.6c.9 0 1.6.7 1.6 1.6v11.4c0 .9-.7 1.6-1.6 1.6H5.2c-.9 0-1.6-.7-1.6-1.6V7.2c0-.9.7-1.6 1.6-1.6Z" />
      <path d="M3.8 10.2c5.4-.2 10.9-.2 16.4 0" />
      <path d="M8.2 3.4v3.8M15.8 3.4v3.8" />
      <path d="M8 14.2h.01M12 14.2h.01M16 14.2h.01M8 17.2h.01M12 17.2h.01" strokeWidth={2.4} />
    </Svg>
  );
}

export function GuestsIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M9.2 11.4a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6Z" />
      <path d="M3.4 19.6c.4-3.3 2.8-5.4 5.8-5.4s5.4 2.1 5.8 5.4" />
      <path d="M15.6 5.2c1.6.3 2.7 1.6 2.7 3.1s-1.1 2.9-2.7 3.1" />
      <path d="M17.4 14.6c1.9.6 3 2.4 3.2 5" />
    </Svg>
  );
}

export function ClockIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 20.4a8.4 8.4 0 1 0 0-16.8 8.4 8.4 0 0 0 0 16.8Z" />
      <path d="M12 7.6v4.6l3 1.9" />
    </Svg>
  );
}

/** Morning: a cup with steam. */
export function CupIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.6 10h11.2v4.4c0 3-2.5 5.4-5.6 5.4s-5.6-2.4-5.6-5.4V10Z" />
      <path d="M15.8 11.4h1.4a2.4 2.4 0 0 1 0 4.8h-1.8" />
      <path d="M8.2 3.8c-.8 1 .8 2-.1 3.2M11.6 3.8c-.8 1 .8 2-.1 3.2" />
    </Svg>
  );
}

/** Lunch: sun. */
export function SunIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 16.2a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4Z" />
      <path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4" />
    </Svg>
  );
}

/** Dinner: crescent moon. */
export function MoonIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M19.6 14.6A8 8 0 0 1 9.4 4.4a8.2 8.2 0 1 0 10.2 10.2Z" />
      <path d="M16.4 4.2v2.4M15.2 5.4h2.4" />
    </Svg>
  );
}

export function InfoIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 20.4a8.4 8.4 0 1 0 0-16.8 8.4 8.4 0 0 0 0 16.8Z" />
      <path d="M12 11v5.2" />
      <path d="M12 7.8h.01" strokeWidth={2.6} />
    </Svg>
  );
}

export function BagIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5.4 8.2h13.2l-1.1 10.6c-.1 1-.9 1.7-1.9 1.7H8.4c-1 0-1.8-.7-1.9-1.7L5.4 8.2Z" />
      <path d="M9 10.6V7.2a3 3 0 0 1 6 0v3.4" />
    </Svg>
  );
}

/** Cloche on a plate: large decorative art for the "book" tile. */
export function ClocheArt(p: IconProps) {
  return (
    <Svg strokeWidth={1.3} {...p}>
      <path d="M3 17.6h18" />
      <path d="M4.4 17.4c0-4.4 3.4-7.9 7.6-7.9s7.6 3.5 7.6 7.9" />
      <path d="M12 9.4V7.8" />
      <path d="M10.6 7.6h2.8" />
      <path d="M7.6 14.2c.6-1.4 1.6-2.4 2.9-3" />
      <path d="M4.2 20.2h15.6" />
    </Svg>
  );
}

/** Takeaway bag with handles and a fold: large decorative art. */
export function BagArt(p: IconProps) {
  return (
    <Svg strokeWidth={1.3} {...p}>
      <path d="M4.8 8.4h14.4l-1 11.6c-.1.8-.7 1.4-1.5 1.4H7.3c-.8 0-1.4-.6-1.5-1.4l-1-11.6Z" />
      <path d="M8.8 11V6.8a3.2 3.2 0 0 1 6.4 0V11" />
      <path d="M9.4 15.4c1.6 1 3.6 1 5.2 0" />
    </Svg>
  );
}

export function CheckIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5 12.6c1.6 1.4 3 2.9 4.4 4.6 3.1-4 6.2-7.4 9.6-10.6" />
    </Svg>
  );
}

export function PinIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 21c-3.8-4.2-6.2-7.6-6.2-10.6a6.2 6.2 0 0 1 12.4 0c0 3-2.4 6.4-6.2 10.6Z" />
      <path d="M12 12.4a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z" />
    </Svg>
  );
}

export function SparkIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 3.6c.5 4.1 2.3 6 6.4 6.6-4.1.6-5.9 2.5-6.4 6.6-.5-4.1-2.3-6-6.4-6.6 4.1-.6 5.9-2.5 6.4-6.6Z" />
      <path d="M18.6 16.2c.2 1.3.8 1.9 2 2.1-1.2.2-1.8.8-2 2.1-.2-1.3-.8-1.9-2-2.1 1.2-.2 1.8-.8 2-2.1Z" />
    </Svg>
  );
}
