import { useMemo } from "react";

interface Props {
  pct: number;
  message: string;
  ready: boolean;
  leaving: boolean;
  onStart: () => void;
  error?: string | null;
}

export default function Intro({ pct, message, ready, leaving, onStart, error }: Props) {
  const bubbles = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        left: (i * 53) % 100,
        size: 6 + ((i * 7) % 18),
        dur: 9 + ((i * 5) % 11),
        delay: -((i * 3) % 13),
      })),
    []
  );

  return (
    <div
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center overflow-hidden px-6 text-center transition-opacity duration-[1400ms] ${leaving ? "pointer-events-none opacity-0" : "opacity-100"}`}
      style={{ background: "radial-gradient(ellipse at 50% 20%, #0f6e80 0%, #083a4c 38%, #031a24 80%)" }}
    >
      {/* light shafts */}
      <div className="pointer-events-none absolute inset-0 opacity-60" style={{ background: "repeating-linear-gradient(104deg, rgba(150,240,255,0.0) 0px, rgba(150,240,255,0.09) 60px, rgba(150,240,255,0.0) 140px)", maskImage: "linear-gradient(180deg, #000 0%, transparent 85%)", WebkitMaskImage: "linear-gradient(180deg, #000 0%, transparent 85%)" }} />
      {bubbles.map((b, i) => (
        <span key={i} className="bubble" style={{ left: `${b.left}%`, width: b.size, height: b.size, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }} />
      ))}

      <div className="anim-fade-up relative z-10 max-w-xl">
        <div className="mb-3 text-[11px] font-medium uppercase tracking-[0.42em] text-cyan-200/70">An interactive 3D expedition</div>
        <h1 className="font-display text-5xl font-semibold tracking-[0.12em] text-transparent sm:text-7xl" style={{ backgroundImage: "linear-gradient(180deg, #f4ffff 10%, #8de6f2 55%, #3fb4c8 100%)", WebkitBackgroundClip: "text", backgroundClip: "text", filter: "drop-shadow(0 4px 24px rgba(40,200,230,0.35))" }}>
          THALASSARA
        </h1>
        <div className="font-display mt-2 text-lg tracking-[0.35em] text-cyan-100/80 sm:text-xl">THE DROWNED CITY</div>
        <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed text-cyan-50/70 sm:text-base">
          Nine hundred years beneath the waves, a lost civilization waits. Wake its glowing reefs, read the secrets of its relics, and decode the five hidden seals that guard a sunken vault.
        </p>

        <div className="mx-auto mt-9 h-12 w-72 max-w-full">
          {error ? (
            <p className="text-sm text-rose-200">{error}</p>
          ) : !ready ? (
            <div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-teal-200 transition-all duration-500" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-3 text-xs tracking-wide text-cyan-100/60 anim-shimmer">{message}</div>
            </div>
          ) : (
            <button
              onClick={onStart}
              className="anim-fade-up group relative mx-auto inline-flex items-center gap-3 rounded-full border border-cyan-200/40 bg-cyan-300/10 px-9 py-3 text-sm font-semibold uppercase tracking-[0.3em] text-cyan-50 shadow-[0_0_40px_rgba(70,220,240,0.25)] transition hover:bg-cyan-300/20 hover:shadow-[0_0_60px_rgba(70,220,240,0.45)] active:scale-95"
            >
              <span className="h-2 w-2 rounded-full bg-cyan-200 anim-shimmer" />
              Dive in
            </button>
          )}
        </div>
        <p className="mt-8 text-[11px] tracking-wider text-cyan-100/45">Best with sound on · headphones recommended</p>
      </div>
    </div>
  );
}
