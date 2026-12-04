import { GLYPH_PATHS, GlyphId } from "../scene/content";

export function Glyph({ id, className = "w-8 h-8", stroke = 5 }: { id: GlyphId; className?: string; stroke?: number }) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={GLYPH_PATHS[id]} />
    </svg>
  );
}

const base = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const IconSound = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" {...base}>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
    {on ? (
      <>
        <path d="M15.5 9a4 4 0 0 1 0 6" />
        <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
      </>
    ) : (
      <>
        <path d="M16 9.5l5 5" />
        <path d="M21 9.5l-5 5" />
      </>
    )}
  </svg>
);

export const IconBook = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" {...base}>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16z" />
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M9 8h7M9 11h5" />
  </svg>
);

export const IconTour = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" {...base}>
    <rect x="3" y="6.5" width="13" height="11" rx="2" />
    <path d="M16 11l5-3v8l-5-3" />
  </svg>
);

export const IconHome = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" {...base}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
  </svg>
);

export const IconClose = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" {...base}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const IconRelic = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" {...base}>
    <path d="M12 3l2.4 5.2 5.6.7-4.1 3.9 1 5.6L12 15.6 7.1 18.4l1-5.6L4 8.9l5.6-.7L12 3z" />
  </svg>
);

export const IconReef = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" {...base}>
    <path d="M12 21v-8M12 13c-3 0-4-3-4-6M12 13c3 0 4-3 4-6M12 17c-2.5 0-3.5-1.5-3.5-3.5M12 17c2.5 0 3.5-1.5 3.5-3.5" />
    <circle cx="8" cy="5.5" r="1.1" />
    <circle cx="16" cy="5.5" r="1.1" />
  </svg>
);

export const IconKey = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" {...base}>
    <circle cx="8" cy="12" r="3.5" />
    <path d="M11.5 12H21M17 12v3M20 12v2" />
  </svg>
);
