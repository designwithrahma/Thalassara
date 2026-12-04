import { useEffect, useState } from "react";
import type { Progress } from "../scene/World";
import { IconBook, IconHome, IconKey, IconReef, IconRelic, IconSound, IconTour } from "./Icons";

interface Props {
  telemetry: {location:string;depth:number;heading:number;fps:number};
  onSettings:()=>void;
  progress: Progress | null;
  muted: boolean;
  touring: boolean;
  caption: string | null;
  hover: string | null;
  whisper: string;
  onSound: () => void;
  onJournal: () => void;
  onTour: () => void;
  onHome: () => void;
}

function Chip({ icon, label, value, total, tone }: { icon: React.ReactNode; label: string; value: number; total: number; tone: string }) {
  const done = value >= total;
  return (
    <div className="flex items-center gap-1.5" title={label}>
      <span className={tone}>{icon}</span>
      <span className="text-[11px] font-semibold tabular-nums text-cyan-50 sm:text-xs">
        {value}
        <span className="text-cyan-100/45">/{total}</span>
      </span>
      <span className={`hidden text-[10px] uppercase tracking-wider sm:inline ${done ? "text-amber-200" : "text-cyan-100/50"}`}>{label}</span>
    </div>
  );
}

function RoundBtn({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`glass pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full text-cyan-50 transition hover:bg-cyan-300/15 active:scale-90 sm:h-11 sm:w-11 ${active ? "ring-1 ring-cyan-200/60" : ""}`}
    >
      {children}
    </button>
  );
}

export default function Hud(p: Props) {
  const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const [hintOpen, setHintOpen] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setHintOpen(false), 22000);
    return () => window.clearTimeout(id);
  }, []);

  const hints: [string, string][] = coarse
    ? [
        ["Drag", "look around"],
        ["Joystick", "swim"],
        ["↑ / ↓", "depth"],
        ["Tap", "glowing things"],
      ]
    : [
        ["Drag", "look"],
        ["E / Q", "depth"],
        ["F", "interact"],
        ["WASD", "swim"],
        ["Click", "glowing things"],
      ];

  const pr = p.progress;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <div className="vignette absolute inset-0" />

      {/* cinematic letterbox during tours */}
      <div className={`absolute inset-x-0 top-0 bg-black transition-all duration-1000 ${p.touring ? "h-[9vh]" : "h-0"}`} />
      <div className={`absolute inset-x-0 bottom-0 bg-black transition-all duration-1000 ${p.touring ? "h-[9vh]" : "h-0"}`} />

      <div className="navigation-readout"><span>{p.telemetry.location}</span><div><span>{p.telemetry.depth} m</span><span aria-label="Compass bearing">{["N","NE","E","SE","S","SW","W","NW"][Math.round(p.telemetry.heading/45)%8]} {p.telemetry.heading}°</span></div></div>
      <div className="aim-point" aria-hidden="true"/>
      {/* top-left: title + progress */}
      <div className="safe-t safe-l absolute left-0 top-0">
        <div className="glass pointer-events-auto rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="font-display hidden text-[13px] font-semibold tracking-[0.3em] text-cyan-50 sm:block">THALASSARA</div>
          <div className="flex items-center gap-3 sm:mt-1.5 sm:gap-4">
            <Chip icon={<IconRelic />} label="Relics" value={pr?.relics.length ?? 0} total={pr?.relicTotal ?? 8} tone="text-amber-200" />
            <Chip icon={<IconKey />} label="Seals" value={pr?.symbols.length ?? 0} total={pr?.symbolTotal ?? 5} tone="text-cyan-200" />
            <Chip icon={<IconReef />} label="Reef" value={Math.min(pr?.corals ?? 0, pr?.coralGoal ?? 12)} total={pr?.coralGoal ?? 12} tone="text-fuchsia-300" />
          </div>
        </div>
      </div>

      {/* top-right: controls */}
      <div className="hud-actions safe-t safe-r absolute right-0 top-0 flex gap-2">
        <RoundBtn label="Pause and settings" onClick={p.onSettings}><span aria-hidden="true">Ⅱ</span></RoundBtn>
        <RoundBtn label={p.muted ? "Unmute" : "Mute"} onClick={p.onSound}>
          <IconSound on={!p.muted} />
        </RoundBtn>
        <RoundBtn label="Explorer's journal" onClick={p.onJournal}>
          <IconBook />
        </RoundBtn>
        <RoundBtn label={p.touring ? "Stop cinematic tour" : "Cinematic tour"} onClick={p.onTour} active={p.touring}>
          <IconTour />
        </RoundBtn>
        <RoundBtn label="Reset view" onClick={p.onHome}>
          <IconHome />
        </RoundBtn>
      </div>

      {/* tour caption */}
      {p.caption && (
        <div key={p.caption} className="anim-fade-up absolute inset-x-0 bottom-[11vh] flex justify-center px-6">
          <div className="font-display max-w-xl text-center text-lg tracking-[0.12em] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)] sm:text-2xl">{p.caption}</div>
        </div>
      )}

      {/* bottom-left: controls hint */}
      <div className="safe-b safe-l absolute bottom-0 left-0 max-w-[calc(100%-1rem)]">
        {hintOpen ? (
          <div className="glass pointer-events-auto anim-fade-in flex max-w-full items-center gap-2 rounded-2xl py-2 pl-3 pr-2 text-[11px] text-cyan-50/90 sm:text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {hints.map(([k, v]) => (
                <span key={k} className="whitespace-nowrap">
                  <kbd className="mr-1 rounded-md border border-cyan-200/25 bg-cyan-200/10 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-50">{k}</kbd>
                  <span className="text-cyan-100/65">{v}</span>
                </span>
              ))}
            </div>
            <button onClick={() => setHintOpen(false)} aria-label="Hide controls hint" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-cyan-100/60 hover:bg-white/10">
              ×
            </button>
          </div>
        ) : (
          <button onClick={() => setHintOpen(true)} aria-label="Show controls" className="glass pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold text-cyan-50">
            ?
          </button>
        )}
      </div>

      {/* bottom-centre: hover label + whisper */}
      {!p.caption && (
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 px-16 sm:px-4" style={{ paddingBottom: "calc(3.5rem + env(safe-area-inset-bottom))" }}>
          <div className={`transition-all duration-200 ${p.hover ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}>
            <div className="glass rounded-full px-4 py-1.5 text-xs font-medium tracking-wide text-cyan-50">{p.hover ?? "\u00a0"}</div>
          </div>
          {p.whisper && <div className="hidden max-w-md text-center text-[12px] italic leading-snug text-cyan-100/60 drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)] md:block">{p.whisper}</div>}
        </div>
      )}
    </div>
  );
}
