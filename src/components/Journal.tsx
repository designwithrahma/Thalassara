import { useDialog } from "./useDialog";
import { RELICS, SYMBOLS } from "../scene/content";
import type { Progress } from "../scene/World";
import { Glyph, IconClose } from "./Icons";

interface Props {
  progress: Progress;
  onClose: () => void;
  onRelic: (id: string) => void;
  onSymbol: (id: string) => void;
}

function Bar({ value, total, tone }: { value: number; total: number; tone: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className={`h-full rounded-full transition-all duration-700 ${tone}`} style={{ width: `${Math.min(100, (value / total) * 100)}%` }} />
    </div>
  );
}

function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold uppercase tracking-[0.25em] text-cyan-100/80">{title}</h3>
        <span className="text-xs text-cyan-100/60">{right}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

export default function Journal({ progress: p, onClose, onRelic, onSymbol }: Props) {
  const dialog=useDialog(onClose);
  const reefDone = p.corals >= p.coralGoal;
  const secrets = p.relics.length + p.symbols.length + (p.vaultOpen ? 1 : 0) + (p.treasure ? 1 : 0) + (reefDone ? 1 : 0);
  const total = p.relicTotal + p.symbolTotal + 3;
  const pct = Math.round((secrets / total) * 100);

  return (
    <div className="anim-fade-in absolute inset-0 z-40 flex items-center justify-center bg-[#021018]/60 p-3 backdrop-blur-[3px] sm:p-6" onClick={onClose}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-label="Explorer’s journal" tabIndex={-1} className="journal-panel glass thin-scroll relative flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 pb-4 pt-5 sm:px-7">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.35em] text-cyan-200/60">Explorer's Journal</div>
            <h2 className="font-display mt-1 text-2xl font-semibold tracking-wide text-white">Secrets of Thalassara</h2>
            <div className="mt-3 flex items-center gap-3">
              <div className="w-32 sm:w-64">
                <Bar value={secrets} total={total} tone="bg-gradient-to-r from-cyan-300 to-amber-200" />
              </div>
              <span className="text-xs font-semibold tabular-nums text-cyan-50">{pct}%</span>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close journal" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 text-cyan-50 transition hover:bg-white/10">
            <IconClose />
          </button>
        </div>

        <div role="region" aria-label="Expedition records" tabIndex={0} className="thin-scroll overflow-y-auto px-5 pb-6 sm:px-7">
          <Section title="Relics" right={`${p.relics.length} / ${p.relicTotal}`}>
            {RELICS.map((r) => {
              const found = p.relics.includes(r.id);
              return (
                <div key={r.id} className={`rounded-2xl border px-4 py-3 ${found ? "border-amber-200/25 bg-amber-200/[0.05]" : "border-white/10 bg-white/[0.03]"}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className={`font-display truncate text-sm font-semibold tracking-wide ${found ? "text-amber-100" : "text-cyan-100/60"}`}>{found ? r.name : r.secret && !p.pearlUnlocked ? "A secret relic" : "Undiscovered relic"}</div>
                      <div className="text-[10px] uppercase tracking-[0.18em] text-cyan-100/60">{found ? r.place : "Location unknown"}</div>
                    </div>
                    {found && (
                      <button onClick={() => onRelic(r.id)} className="shrink-0 rounded-full border border-amber-200/30 px-3 py-1.5 text-[11px] font-medium text-amber-100 transition hover:bg-amber-200/10">
                        Revisit
                      </button>
                    )}
                  </div>
                  <p className={`mt-1.5 text-[12.5px] leading-relaxed ${found ? "text-cyan-50/75" : "italic text-cyan-100/60"}`}>{found ? r.lore : r.hint}</p>
                </div>
              );
            })}
          </Section>

          <Section title="Hidden seals" right={`${p.symbols.length} / ${p.symbolTotal}`}>
            {SYMBOLS.map((s) => {
              const found = p.symbols.includes(s.id);
              return (
                <div key={s.id} className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${found ? "border-cyan-200/30 bg-cyan-200/[0.05]" : "border-white/10 bg-white/[0.03]"}`}>
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${found ? "border-cyan-200/40 text-cyan-200" : "border-white/10 text-white/15"}`}>
                    <Glyph id={s.id} className="h-7 w-7" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={`font-display text-sm font-semibold tracking-wide ${found ? "text-cyan-50" : "text-cyan-100/55"}`}>{found ? s.name : "Unknown seal"}</div>
                    <p className={`mt-0.5 text-[12.5px] leading-relaxed ${found ? "text-cyan-50/75" : "italic text-cyan-100/60"}`}>{found ? s.lore : s.hint}</p>
                  </div>
                  {found && (
                    <button onClick={() => onSymbol(s.id)} className="shrink-0 rounded-full border border-cyan-200/30 px-3 py-1.5 text-[11px] font-medium text-cyan-100 transition hover:bg-cyan-200/10">
                      Revisit
                    </button>
                  )}
                </div>
              );
            })}
          </Section>

          <Section title="Places recorded" right={`${p.locations.length} visited`}>
            <p className="text-sm leading-relaxed text-cyan-100/70">{p.locations.length ? p.locations.join(" · ") : "Your expedition record begins when you enter the water."}</p>
          </Section>
          <Section title="The living reef" right={`${p.corals} corals awakened`}>
            <div className="rounded-2xl border border-fuchsia-300/20 bg-fuchsia-300/[0.04] px-4 py-3">
              <Bar value={Math.min(p.corals, p.coralGoal)} total={p.coralGoal} tone="bg-gradient-to-r from-fuchsia-400 to-cyan-300" />
              <p className="mt-2 text-[12.5px] leading-relaxed text-cyan-50/70">
                {reefDone
                  ? p.pearlUnlocked
                    ? "The reef is fully awake. Keep touching corals to light the whole sea."
                    : "The reef is awake…"
                  : `Touch corals to wake their bioluminescence. ${p.coralGoal - p.corals} more will make the reef awaken.`}
              </p>
            </div>
          </Section>

          <Section title="The sunken vault" right={p.treasure ? "Treasure claimed" : p.vaultOpen ? "Open" : "Sealed"}>
            <div className="rounded-2xl border border-yellow-200/20 bg-yellow-200/[0.04] px-4 py-3">
              <Bar value={p.symbols.length} total={p.symbolTotal} tone="bg-gradient-to-r from-yellow-200 to-amber-400" />
              <p className="mt-2 text-[12.5px] leading-relaxed text-cyan-50/70">
                {p.treasure
                  ? "You opened the chest and claimed the Treasure of Thalassara."
                  : p.vaultOpen
                    ? "The door has sunk into the floor. Go and touch the chest."
                    : `A great stone door waits in the north-western cave. It opens when all ${p.symbolTotal} seals are lit (${p.symbols.length} so far).`}
              </p>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
