import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Settings from "./components/Settings";
import MobileControls from "./components/MobileControls";
import { defaults, loadSave, type Settings as Preferences } from "./scene/save";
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
  if (p.treasure)
    return "You have uncovered the heart of Thalassara. The sea still holds more secrets…";
  if (p.vaultOpen) return "The vault is open. Touch the chest.";
  if (seals === p.symbolTotal)
    return "All seals are lit. Stone is moving in the north-west…";
  if (p.corals === 0 && relics === 0 && seals === 0) return WHISPERS[0];
  if (p.corals === 0) return WHISPERS[1];
  if (relics === 0) return WHISPERS[2];
  if (seals === 0) return WHISPERS[3];
  if (p.corals >= p.coralGoal && !p.relics.includes("pearl"))
    return "The reef is awake. Something glows in the giant clam of the south-west reef.";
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
  const [panel, setPanel] = useState<"journal" | "settings" | null>(null);
  const journal = panel === "journal";
  const settingsOpen = panel === "settings";
  const [settings, setSettings] = useState<Preferences>(
    () => loadSave()?.settings ?? defaults(),
  );
  const [telemetry, setTelemetry] = useState({
    location: "Central Plaza",
    depth: 60,
    heading: 0,
    fps: 0,
  });
  const [flight, setFlight] = useState(false);
  const [sequence, setSequence] = useState(false);
  const settingsRef = useRef(settings);
  const muted = settings.muted;
  const initialSave = useRef(!!loadSave());
  const timers = useRef<Set<number>>(new Set());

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
          const timer = window.setTimeout(() => {
            timers.current.delete(timer);
            if (!cancelled)
              setToasts((list) => list.filter((x) => x.id !== id));
          }, 5600);
          timers.current.add(timer);
        },
        onHover: (l) => !cancelled && setHover(l),
        onLoad: (pct, msg) => !cancelled && setLoad({ pct, msg }),
        onTour: (c) => !cancelled && setCaption(c),
        onTelemetry: (d) => !cancelled && setTelemetry(d),
        onFlight: (active) => !cancelled && setFlight(active),
        onSequence: (active) => !cancelled && setSequence(active),
        onError: (message) => !cancelled && setError(message),
      });
    } catch (e) {
      console.error(e);
      setError(
        "This experience needs WebGL, which your browser or device couldn't start.",
      );
      return;
    }
    world.current = w;
    w.build()
      .then(() => !cancelled && setReady(true))
      .catch((e: Error) => {
        if (cancelled || e?.message === "disposed") return;
        console.error(e);
        setError(
          "Something went wrong while building the scene. Please reload.",
        );
      });
    return () => {
      cancelled = true;
      timers.current.forEach((t) => clearTimeout(t));
      timers.current.clear();
      w.dispose();
      world.current = null;
    };
  }, []);

  const start = useCallback(() => {
    setStarted(true);
    void world.current?.start();
    const timer = window.setTimeout(() => {
      setIntroGone(true);
      timers.current.delete(timer);
    }, 1600);
    timers.current.add(timer);
  }, []);

  const showPanel = useCallback((next: "journal" | "settings" | null) => {
    const w = world.current;
    // Hand off world state synchronously; React effects run after click handlers.
    if (next) w?.dismissReveal(true);
    w?.setOverlay(next !== null);
    setPanel(next);
  }, []);
  const changeSettings = useCallback((next: Preferences) => {
    settingsRef.current = next;
    setSettings(next);
    world.current?.applySettings(next);
  }, []);
  const toggleSound = useCallback(() => {
    changeSettings({ ...settingsRef.current, muted: !settingsRef.current.muted });
  }, [changeSettings]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!started || e.repeat) return;
      if ((e.target as HTMLElement)?.matches("input,select,textarea")) return;
      const k = e.key.toLowerCase();
      if (k === "j" && !settingsOpen) showPanel(journal ? null : "journal");
      else if (k === "m") toggleSound();
      else if (k === "escape") {
        if (journal) showPanel(null);
        else if (settingsOpen) showPanel(null);
        else if (!reveal && !flight && !caption && !sequence) showPanel("settings");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, toggleSound, settingsOpen, journal, reveal, flight, caption, sequence, showPanel]);

  const whisper = useMemo(() => whisperFor(progress), [progress]);
  const touring = caption !== null;

  return (
    <div className={`relative h-[100dvh] w-screen overflow-hidden bg-[#031a24] ${settings.reducedMotion ? "motion-reduced" : ""}`}>
      <div ref={mount} inert={!!panel || !!reveal || !!error || !started} className="absolute inset-0" />

      {started && (
        <>
          <div inert={!!panel || !!reveal || !!error}>
          <Hud
            telemetry={telemetry}
            onSettings={() => showPanel("settings")}
            progress={progress}
            muted={muted}
            touring={touring}
            caption={caption}
            hover={reveal ? null : hover}
            whisper={reveal ? "" : whisper}
            onSound={toggleSound}
            onJournal={() => {
              world.current?.audio.click();
              showPanel("journal");
            }}
            onTour={() => void world.current?.startTour()}
            onHome={() => world.current?.resetView()}
          />
          </div>
          <Toasts items={toasts} />
          {!journal && !settingsOpen && !reveal && (
            <MobileControls
              onSwim={(x, y, v) => world.current?.swim(x, y, v)}
              onInteract={() => world.current?.interact()}
            />
          )}
          {(flight || touring || sequence) && !journal && !settingsOpen && !reveal && (
            <button
              className="skip-button"
              onClick={() => world.current?.skipSequence()}
            >
              Skip sequence
            </button>
          )}
          {settingsOpen && (
            <Settings
              settings={settings}
              onChange={changeSettings}
              onClose={() => showPanel(null)}
              onRestart={() => world.current?.restartExpedition()}
              onHome={() => {
                showPanel(null);
                world.current?.resetView();
              }}
            />
          )}
          {reveal && !panel && (
            <RevealCard
              data={reveal}
              onClose={() => world.current?.dismissReveal()}
              onJournal={() => {
                showPanel("journal");
              }}
            />
          )}
          {journal && progress && (
            <Journal
              progress={progress}
              onClose={() => showPanel(null)}
              onRelic={(id) => {
                showPanel(null);
                world.current?.flyToRelic(id);
              }}
              onSymbol={(id) => {
                showPanel(null);
                world.current?.flyToSymbol(id);
              }}
            />
          )}
        </>
      )}

      {error && introGone && (
        <div className="modal-backdrop">
          <div className="settings-panel" role="alert">
            <h2>Return to the surface</h2>
            <p>{error}</p>
            <button onClick={() => location.reload()}>
              Reload saved expedition
            </button>
          </div>
        </div>
      )}
      {!introGone && (
        <Intro
          hasSave={initialSave.current}
          pct={load.pct}
          message={load.msg}
          ready={ready}
          leaving={started}
          onStart={start}
          error={error}
        />
      )}
    </div>
  );
}
