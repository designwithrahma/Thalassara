import type { ToastData } from "../scene/World";

export interface ToastItem extends ToastData {
  id: number;
}

const TONE: Record<ToastData["kind"], string> = {
  info: "border-cyan-200/30 text-cyan-100",
  relic: "border-amber-200/45 text-amber-200",
  symbol: "border-cyan-200/50 text-cyan-200",
  reef: "border-fuchsia-300/45 text-fuchsia-200",
  vault: "border-yellow-200/55 text-yellow-200",
};

export default function Toasts({ items }: { items: ToastItem[] }) {
  return (
    <div aria-live="polite" aria-atomic="false" className="pointer-events-none absolute inset-x-0 top-[4.4rem] z-30 flex flex-col items-center gap-2 px-4 sm:top-5">
      {items.map((t) => (
        <div key={t.id} className={`glass anim-toast max-w-sm rounded-2xl border px-4 py-2.5 text-center ${TONE[t.kind]}`}>
          <div className="font-display text-[13px] font-semibold tracking-wide">{t.title}</div>
          {t.text && <div className="mt-0.5 text-[11.5px] leading-snug text-cyan-50/75">{t.text}</div>}
        </div>
      ))}
    </div>
  );
}
