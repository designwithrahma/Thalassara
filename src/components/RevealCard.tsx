import { useDialog } from "./useDialog";
import type { RevealData } from "../scene/World";
import { Glyph } from "./Icons";

const ACCENT: Record<RevealData["kind"], { ring: string; text: string; glow: string; label: string }> = {
  relic: { ring: "border-amber-200/35", text: "text-amber-200", glow: "rgba(255,200,100,0.22)", label: "Forgotten secret" },
  symbol: { ring: "border-cyan-200/35", text: "text-cyan-200", glow: "rgba(90,230,255,0.24)", label: "Seal revealed" },
  treasure: { ring: "border-yellow-200/50", text: "text-yellow-200", glow: "rgba(255,220,110,0.35)", label: "Treasure claimed" },
  pearl: { ring: "border-pink-200/40", text: "text-pink-200", glow: "rgba(255,170,210,0.26)", label: "The reef remembers" },
};

export default function RevealCard({ data, onClose, onJournal }: { data: RevealData; onClose: () => void; onJournal: () => void }) {
  const dialog=useDialog(onClose);
  const a = ACCENT[data.kind];
  return (
    <div className="safe-b pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center px-3 sm:px-6">
      <div
        ref={dialog} role="dialog" aria-modal="true" aria-label={data.title} tabIndex={-1}
        key={data.id}
        className={`reveal-panel glass anim-fade-up pointer-events-auto relative mb-1 w-full max-w-xl overflow-hidden rounded-3xl border ${a.ring} p-5 sm:mb-3 sm:p-6 [@media(max-height:520px)]:p-3 [@media(max-height:520px)]:sm:p-3`}
        style={{ boxShadow: `0 20px 70px rgba(0,8,16,0.6), 0 0 80px ${a.glow}` }}
      >
        <div className="pointer-events-none absolute -top-16 left-1/2 h-32 w-72 -translate-x-1/2 rounded-full blur-3xl" style={{ background: a.glow }} />
        <div className="relative flex items-start gap-4">
          {data.glyph ? (
            <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${a.ring} bg-black/20 ${a.text} sm:h-16 sm:w-16`}>
              <Glyph id={data.glyph} className="h-9 w-9 sm:h-10 sm:w-10" />
            </div>
          ) : null}
          <div className="min-w-0 flex-1">
            <div className={`text-[10px] font-semibold uppercase tracking-[0.32em] ${a.text}`}>{a.label}</div>
            <h2 className="font-display mt-1 text-xl font-semibold leading-tight tracking-wide text-white sm:text-2xl [@media(max-height:520px)]:text-base">{data.title}</h2>
            <div className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-cyan-100/50">{data.subtitle}</div>
          </div>
        </div>
        <p tabIndex={0} role="region" aria-label="Discovery story" className="thin-scroll relative mt-3 max-h-[28vh] overflow-y-auto pr-1 text-[13.5px] leading-relaxed text-cyan-50/85 sm:max-h-[34vh] sm:text-sm [@media(max-height:520px)]:max-h-[24vh] [@media(max-height:520px)]:text-xs">{data.text}</p>
        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 [@media(max-height:520px)]:mt-2">
          <button onClick={onJournal} className="rounded-full px-3 py-2 text-xs font-medium text-cyan-100/70 transition hover:bg-white/10 hover:text-white">
            Open journal
          </button>
          <button onClick={onClose} className="rounded-full border border-cyan-200/40 bg-cyan-300/15 px-6 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-50 transition hover:bg-cyan-300/25 active:scale-95">
            Continue exploring
          </button>
        </div>
      </div>
    </div>
  );
}
