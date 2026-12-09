import { useEffect, type RefObject } from 'react';

/** The keys that step to the next or the previous button: arrows and WASD (owner, 9 Dec 2026: a way on when the mouse is stuck). */
export function keyStep(code: string): 1 | -1 | 0 {
  if (code === 'ArrowRight' || code === 'ArrowDown' || code === 'KeyD' || code === 'KeyS') return 1;
  if (code === 'ArrowLeft' || code === 'ArrowUp' || code === 'KeyA' || code === 'KeyW') return -1;
  return 0;
}

/** Next index in a ring of `count` items, starting from `from` (-1 = nothing chosen yet). */
export function stepIndex(from: number, step: 1 | -1, count: number): number {
  if (count <= 0) return -1;
  if (from < 0) return step > 0 ? 0 : count - 1;
  return (from + step + count) % count;
}

/**
 * Keyboard way through a screen: Space or Enter does `primary` (unless a button has the focus: then it presses that one),
 * arrows and W A S D move the focus between the buttons inside `root`.
 */
export function useKeyNav(root: RefObject<HTMLElement | null>, primary: () => void): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = root.current;
      if (!el) return;
      const buttons = [...el.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
      const active = document.activeElement as HTMLElement | null;
      const onButton = !!active && buttons.includes(active as HTMLButtonElement);
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (onButton) return; // the browser presses the focused button
        e.preventDefault();
        primary();
        return;
      }
      const step = keyStep(e.code);
      if (!step) return;
      e.preventDefault();
      const next = buttons[stepIndex(buttons.findIndex((b) => b === active), step, buttons.length)];
      next?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [root, primary]);
}
