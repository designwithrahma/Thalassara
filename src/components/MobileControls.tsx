import { useEffect, useRef, useState } from "react";

export default function MobileControls({ onSwim, onInteract }: {
  onSwim: (x: number, y: number, v: number) => void;
  onInteract: () => void;
}) {
  const stick = useRef<number | null>(null);
  const depth = useRef(new Map<number, number>());
  const origin = useRef({ x: 0, y: 0 });
  const axes = useRef({ x: 0, y: 0 });
  const swim = useRef(onSwim);
  swim.current = onSwim;
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const send = () => swim.current(axes.current.x, axes.current.y, [...depth.current.values()][depth.current.size - 1] ?? 0);
  const resetStick = (event: { pointerId: number }) => {
    if (stick.current !== event.pointerId) return;
    stick.current = null;
    axes.current = { x: 0, y: 0 };
    setKnob({ x: 0, y: 0 });
    send();
  };
  const releaseDepth = (event: { pointerId: number }) => {
    depth.current.delete(event.pointerId);
    send();
  };
  useEffect(() => {
    const clear = () => {
      stick.current = null; depth.current.clear(); axes.current = { x: 0, y: 0 };
      setKnob({ x: 0, y: 0 }); swim.current(0, 0, 0);
    };
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
      swim.current(0, 0, 0);
    };
  }, []);
  return <div className="mobile-controls" aria-label="Touch swimming controls">
    <div className="swim-stick" role="group" aria-label="Swimming joystick"
      onPointerDown={e => {
        if (stick.current !== null || e.button !== 0) return;
        e.preventDefault(); stick.current = e.pointerId;
        origin.current = { x: e.clientX, y: e.clientY };
        if (e.isTrusted) e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={e => {
        if (stick.current !== e.pointerId) return;
        const dx = e.clientX - origin.current.x, dy = e.clientY - origin.current.y;
        const d = Math.max(38, Math.hypot(dx, dy));
        axes.current = { x: dx / d, y: dy / d };
        setKnob({ x: dx / d * 30, y: dy / d * 30 }); send();
      }} onPointerUp={resetStick} onPointerCancel={resetStick} onLostPointerCapture={resetStick}>
      <span style={{ transform: `translate(${knob.x}px,${knob.y}px)` }} /><small>Swim</small>
    </div>
    <div className="depth-buttons">{[1, -1].map(v => <button key={v} aria-label={v > 0 ? 'Ascend' : 'Descend'}
      onPointerDown={e => {
        if (e.button !== 0) return;
        e.preventDefault(); if (e.isTrusted) e.currentTarget.setPointerCapture?.(e.pointerId);
        depth.current.set(e.pointerId, v); send();
      }} onPointerUp={releaseDepth} onPointerCancel={releaseDepth} onLostPointerCapture={releaseDepth}
      onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();depth.current.set(-v,v);send();}}}
      onKeyUp={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();depth.current.delete(-v);send();}}}
      onBlur={()=>{depth.current.delete(-v);send();}}>{v > 0 ? '↑' : '↓'}</button>)}</div>
    <button className="touch-interact" onClick={onInteract} aria-label="Interact with aimed object">Interact</button>
  </div>;
}
