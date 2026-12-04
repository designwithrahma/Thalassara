import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Hud from "./components/Hud";
import Intro from "./components/Intro";
import Journal from "./components/Journal";
import RevealCard from "./components/RevealCard";
import Toasts, { ToastItem } from "./components/Toasts";
import { WHISPERS } from "./scene/content";
import { Progress, RevealData, World } from "./scene/World";

function whisperFor(p: Progress | null): string {
  if (!p) return WHISPERS[0];
  const relics = p.relics.length;
  const seals = p.symbols.length;
  if (p.treasure) return "You have uncovered the heart of Thalassara. The sea still holds more secrets…";
  if (p.vaultOpen) return "The vault is open. Touch the chest.";
  if (seals === p.symbolTotal) return "All seals are lit. Stone is moving in the north-west…";
  if (p.corals === 0 && relics === 0 && seals === 0) return WHISPERS[0];
  if (p.corals === 0) return WHISPERS[1];
  if (relics === 0) return WHISPERS[2];
  if (seals === 0) return WHISPERS[3];
  if (p.corals >= p.coralGoal && !p.relics.includes("pearl")) return "The reef is awake. Something glows in the giant clam of the south-west reef.";
  if (seals >= 3) return WHISPERS[4];
  return `${p.symbolTotal - seals} seals remain hidden. Drift close to old stone and watch for a shimmer.`;
}

export default function App() {
  const mount = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const toastId = useRef(0);

  const [load, setLoad] = useState({ pct: 0, msg: "Preparing the descent…" });
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [introGone, setIntroGone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [reveal, setReveal] = useState<RevealData | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [hover, setHover] = useState<string | null>(null);
  const [caption, setCaption] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [journal, setJournal] = useState(false);

  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    let cancelled = false;
    let w: World;
    try {
      w = new World(el, {
        onProgress: (p) => !cancelled && setProgress(p),
        onReveal: (r) => !cancelled && setReveal(r),
        onToast: (t) => {
          if (cancelled) return;
          const id = ++toastId.current;
          setToasts((list) => [...list.slice(-2), { ...t, id }]);
          window.setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 5600);
        },
        onHover: (l) => !cancelled && setHover(l),
        onLoad: (pct, msg) => !cancelled && setLoad({ pct, msg }),
        onTour: (c) => !cancelled && setCaption(c),
      });
    } catch (e) {
      console.error(e);
      setError("This experience needs WebGL, which your browser or device couldn't start.");
      return;
    }
    world.current = w;
    w.build()
      .then(() => !cancelled && setReady(true))
      .catch((e: Error) => {
        if (cancelled || e?.message === "disposed") return;
        console.error(e);
        setError("Something went wrong while building the scene. Please reload.");
      });
    return () => {
      cancelled = true;
      w.dispose();
      world.current = null;
    };
  }, []);

  const start = useCallback(() => {
    setStarted(true);
    void world.current?.start();
    window.setTimeout(() => setIntroGone(true), 1600);
  }, []);

  const toggleSound = useCallback(() => {
    setMuted((m) => {
      world.current?.setMuted(!m);
      return !m;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!started) return;
      const k = e.key.toLowerCase();
      if (k === "j") setJournal((j) => !j);
      else if (k === "m") toggleSound();
      else if (k === "escape") setJournal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, toggleSound]);

  const whisper = useMemo(() => whisperFor(progress), [progress]);
  const touring = caption !== null;

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#031a24]">
      <div ref={mount} className="absolute inset-0" />

      {started && (
        <>
          <Hud
            progress={progress}
            muted={muted}
            touring={touring}
            caption={caption}
            hover={reveal ? null : hover}
            whisper={reveal ? "" : whisper}
            onSound={toggleSound}
            onJournal={() => {
              world.current?.audio.click();
              setJournal(true);
            }}
            onTour={() => void world.current?.startTour()}
            onHome={() => world.current?.resetView()}
          />
          <Toasts items={toasts} />
          {reveal && (
            <RevealCard
              data={reveal}
              onClose={() => world.current?.dismissReveal()}
              onJournal={() => {
                setJournal(true);
              }}
            />
          )}
          {journal && progress && (
            <Journal
              progress={progress}
              onClose={() => setJournal(false)}
              onRelic={(id) => {
                setJournal(false);
                world.current?.flyToRelic(id);
              }}
              onSymbol={(id) => {
                setJournal(false);
                world.current?.flyToSymbol(id);
              }}
            />
          )}
        </>
      )}

      {!introGone && <Intro pct={load.pct} message={load.msg} ready={ready} leaving={started} onStart={start} error={error} />}
    </div>
  );
}
