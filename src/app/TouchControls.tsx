import { useEffect, useRef, useState } from 'react';
import type { TruckBridge } from '../game/truck/bridge';
import type { UiText } from '../i18n';
import { controlStyle, loadLayout, saveLayout, clampPos, DEFAULT_LAYOUT, SCALE_MAX, SCALE_MIN, type TouchControlId, type TouchLayout } from './touchLayout';

const RADIUS = 56; // in CSS pixels at scale 1; the stick is scaled by the layout, so the pointer maths scales with it

/**
 * Phone and tablet controls (8.1b): drag anywhere to look, a stick to walk, a Use button for the
 * object in the middle of the view, and a lens button (the menu button is the one in the corner). Everything else (the
 * tablet, word blocks, the on-screen keyboard) already works by touch.
 */
export function TouchControls({ bridge, t, canvasParent, onLens }: { bridge: TruckBridge; t: UiText; canvasParent: HTMLElement | null; onLens?: () => void }) {
  const look = useRef<{ id: number; x: number; y: number } | null>(null);
  const stick = useRef<{ id: number; x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [layout] = useState(loadLayout);

  // Looking: a drag on the picture itself (the canvas), so the talk bubble, the tablet and
  // every other panel above it keep working by touch.
  useEffect(() => {
    const canvas = canvasParent?.querySelector('canvas');
    if (!canvas) return;
    canvas.style.touchAction = 'none';
    const down = (e: PointerEvent) => {
      if (look.current) return;
      look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const l = look.current;
      if (!l || l.id !== e.pointerId) return;
      bridge.emit('touchLook', { dx: e.clientX - l.x, dy: e.clientY - l.y });
      l.x = e.clientX;
      l.y = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (look.current?.id === e.pointerId) look.current = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      look.current = null;
    };
  }, [bridge, canvasParent]);

  const onStickDown = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    stick.current = { id: e.pointerId, x: box.left + box.width / 2, y: box.top + box.height / 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
    onStickMove(e);
  };
  const onStickMove = (e: React.PointerEvent) => {
    const s = stick.current;
    if (!s || s.id !== e.pointerId) return;
    const r = RADIUS * layout.scale;
    let x = (e.clientX - s.x) / r;
    let y = (e.clientY - s.y) / r;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    setKnob({ x: x * r * 0.7, y: y * r * 0.7 });
    bridge.emit('touchMove', { x, y });
  };
  const onStickUp = (e: React.PointerEvent) => {
    if (stick.current?.id !== e.pointerId) return;
    stick.current = null;
    setKnob({ x: 0, y: 0 });
    bridge.emit('touchMove', { x: 0, y: 0 });
  };

  return (
    <div className="touch-layer">
      <div className="touch-stick" style={controlStyle(layout, 'stick')} onPointerDown={onStickDown} onPointerMove={onStickMove} onPointerUp={onStickUp} onPointerCancel={onStickUp} aria-label={t.touchWalk}>
        <div className="touch-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <button className="touch-button touch-use" style={controlStyle(layout, 'use')} onClick={() => bridge.emit('touchUse', true)}>
        {t.touchUse}
      </button>
      {onLens && (
        <button className="touch-button touch-lens" style={controlStyle(layout, 'lens')} onClick={onLens} aria-label={t.touchLens}>
          🔍
        </button>
      )}
    </div>
  );
}

const LABEL: Record<TouchControlId, keyof Pick<UiText, 'touchWalk' | 'touchUse' | 'touchLens'>> = { stick: 'touchWalk', use: 'touchUse', lens: 'touchLens' };

/** A full-screen editor (opened from Settings): drag each control to where the thumbs rest, change the size. */
export function TouchLayoutEditor({ t, onClose }: { t: UiText; onClose: () => void }) {
  const [layout, setLayout] = useState<TouchLayout>(loadLayout);
  const drag = useRef<{ id: TouchControlId; pointer: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const commit = (next: TouchLayout) => {
    setLayout(next);
    saveLayout(next);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const box = stage.current?.getBoundingClientRect();
    if (!d || d.pointer !== e.pointerId || !box) return;
    const p = clampPos({ x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height });
    setLayout((l) => ({ ...l, pos: { ...l.pos, [d.id]: p } }));
  };
  const end = (e: React.PointerEvent) => {
    if (drag.current?.pointer !== e.pointerId) return;
    drag.current = null;
    setLayout((l) => {
      saveLayout(l);
      return l;
    });
  };
  const handle = (id: TouchControlId, className: string, inner: React.ReactNode) => (
    <div
      className={`${className} touch-edit-item`}
      style={controlStyle(layout, id)}
      onPointerDown={(e) => {
        drag.current = { id, pointer: e.pointerId };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={onMove}
      onPointerUp={end}
      onPointerCancel={end}
      aria-label={t[LABEL[id]]}
    >
      {inner}
    </div>
  );
  return (
    <div className="touch-editor" ref={stage} role="dialog" aria-label={t.touchLayoutTitle}>
      {handle('stick', 'touch-stick', <div className="touch-knob" />)}
      {handle('use', 'touch-button touch-use', t.touchUse)}
      {handle('lens', 'touch-button touch-lens', '🔍')}
      <div className="touch-editor-panel">
        <strong>{t.touchLayoutTitle}</strong>
        <span>{t.touchLayoutHelp}</span>
        <label>
          {t.touchLayoutSize}
          <input type="range" min={SCALE_MIN} max={SCALE_MAX} step={0.05} value={layout.scale} onChange={(e) => commit({ ...layout, scale: Number(e.target.value) })} />
        </label>
        <span className="touch-editor-buttons">
          <button className="menu-button" onClick={() => commit(DEFAULT_LAYOUT)}>
            {t.touchLayoutReset}
          </button>
          <button className="menu-button menu-button-main" onClick={onClose}>
            {t.touchLayoutDone}
          </button>
        </span>
      </div>
    </div>
  );
}
