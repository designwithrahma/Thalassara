import { useState } from "react";
import type { Settings as Preferences } from "../scene/save";
import { useDialog } from "./useDialog";
export default function Settings({
  settings,
  onChange,
  onClose,
  onRestart,
  onHome,
}: {
  settings: Preferences;
  onChange: (s: Preferences) => void;
  onClose: () => void;
  onRestart: () => void;
  onHome: () => void;
}) {
  const ref = useDialog(onClose);
  const [confirm, setConfirm] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const change = (patch: Partial<Preferences>) =>
    onChange({ ...settings, ...patch });
  return (
    <div className="modal-backdrop">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        tabIndex={-1}
        className="settings-panel thin-scroll"
      >
        <div className="panel-heading">
          <div>
            <p>Expedition preferences</p>
            <h2 id="settings-title">A moment of stillness</h2>
          </div>
          <button aria-label="Close settings" onClick={onClose}>
            ×
          </button>
        </div>
        <label className="setting-row">
          Graphics quality
          <select
            value={settings.quality}
            onChange={(e) =>
              change({ quality: e.target.value as Preferences["quality"] })
            }
          >
            {["auto", "low", "medium", "high", "ultra"].map((q) => (
              <option key={q}>{q}</option>
            ))}
          </select>
        </label>
        <p className="setting-note">
          Auto measures frame time and reduces resolution under sustained load.
          Low also reduces particles and disables shadows and light shafts.
          Interactive content is unchanged.
        </p>
        {(["volume", "ambient", "effects"] as const).map((key) => (
          <label className="setting-row" key={key}>
            <span>
              {key === "volume"
                ? "Master volume"
                : key === "ambient"
                  ? "Ocean ambience"
                  : "Discovery effects"}
            </span>
            <input
              aria-label={key}
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings[key]}
              onChange={(e) => change({ [key]: Number(e.target.value) })}
            />
          </label>
        ))}
        <label className="setting-row">
          Mute sound
          <input
            type="checkbox"
            checked={settings.muted}
            onChange={(e) => change({ muted: e.target.checked })}
          />
        </label>
        <label className="setting-row">
          Reduced motion
          <input
            type="checkbox"
            checked={settings.reducedMotion}
            onChange={(e) => change({ reducedMotion: e.target.checked })}
          />
        </label>
        <label className="setting-row">
          Look sensitivity
          <input
            aria-label="Look sensitivity"
            type="range"
            min="0.3"
            max="2"
            step="0.1"
            value={settings.sensitivity}
            onChange={(e) => change({ sensitivity: Number(e.target.value) })}
          />
        </label>
        <section className="control-record">
          <h3>Finding your way</h3>
          <p>
            WASD / arrow keys to swim · Drag to look
            <br />
            Space or E to ascend · Q to descend · Shift for speed
            <br />
            Click a nearby discovery, or aim and press F<br />J for journal · M
            for sound · Escape to skip or pause
          </p>
          <p>
            On touchscreens: left joystick to swim, drag the world to look, ↑ /
            ↓ for depth, and the central action button to interact.
          </p>
        </section>
        <div className="settings-actions">
          <button onClick={onClose}>Resume expedition</button>
          <button onClick={onHome}>Return to safe water</button>
        </div>
        {document.fullscreenEnabled && (
          <button
            className="text-action"
            onClick={() => {
              const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
              void action.then(()=>setFullscreenError("")).catch(()=>setFullscreenError("Fullscreen is unavailable in this browser or embedded preview. Continue in the current window."));
            }}
          >
            Toggle fullscreen
          </button>
        )}
        {fullscreenError && <p role="status" className="setting-note">{fullscreenError}</p>}
        {confirm ? (
          <div className="restart-confirm" role="alert">
            <p>Erase discoveries and begin a new expedition?</p>
            <button onClick={onRestart}>Erase and restart</button>
            <button onClick={() => setConfirm(false)}>
              Keep my expedition
            </button>
          </div>
        ) : (
          <button className="text-action" onClick={() => setConfirm(true)}>
            Restart expedition…
          </button>
        )}
      </div>
    </div>
  );
}
