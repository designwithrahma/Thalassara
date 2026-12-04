import { useRef, useState } from "react";
export default function MobileControls({
  onSwim,
  onInteract,
}: {
  onSwim: (x: number, y: number, v: number) => void;
  onInteract: () => void;
}) {
  const pointer = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const axes = useRef({ x: 0, y: 0, v: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const send = () => onSwim(axes.current.x, axes.current.y, axes.current.v);
  const reset = (event?: { pointerId: number }) => {
    if (event && pointer.current !== event.pointerId) return;
    pointer.current = null;
    axes.current.x = axes.current.y = 0;
    setKnob({ x: 0, y: 0 });
    send();
  };
  return (
    <div className="mobile-controls" aria-label="Touch swimming controls">
      <div
        className="swim-stick"
        role="group"
        aria-label="Swimming joystick"
        onPointerDown={(e) => {
          if (pointer.current !== null) return;
          e.preventDefault();
          pointer.current = e.pointerId;
          origin.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (pointer.current !== e.pointerId) return;
          const dx = e.clientX - origin.current.x,
            dy = e.clientY - origin.current.y;
          const d = Math.max(38, Math.hypot(dx, dy));
          axes.current.x = dx / d;
          axes.current.y = dy / d;
          setKnob({ x: (dx / d) * 30, y: (dy / d) * 30 });
          send();
        }}
        onPointerUp={reset}
        onPointerCancel={reset}
        onLostPointerCapture={reset}
      >
        <span style={{ transform: `translate(${knob.x}px,${knob.y}px)` }} />
        <small>Swim</small>
      </div>
      <div className="depth-buttons">
        {[1, -1].map((v) => (
          <button
            key={v}
            aria-label={v > 0 ? "Ascend" : "Descend"}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              axes.current.v = v;
              send();
            }}
            onPointerUp={() => {
              axes.current.v = 0;
              send();
            }}
            onPointerCancel={() => {
              axes.current.v = 0;
              send();
            }}
            onLostPointerCapture={() => {
              axes.current.v = 0;
              send();
            }}
          >
            {v > 0 ? "↑" : "↓"}
          </button>
        ))}
      </div>
      <button
        className="touch-interact"
        onClick={onInteract}
        aria-label="Interact with aimed object"
      >
        Interact
      </button>
    </div>
  );
}
