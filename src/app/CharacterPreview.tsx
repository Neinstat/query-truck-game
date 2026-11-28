import { useEffect, useRef } from 'react';
import { buildPlayer } from '../game/truck/character';
import { mountPreview } from '../game/truck/preview';

/** The player's character, turning slowly on a card (9.15). */
export function CharacterPreview({ label }: { label: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    try {
      return mountPreview(el, buildPlayer());
    } catch {
      return undefined; // no WebGL: the card stays empty
    }
  }, []);
  return <div className="character-preview" ref={host} role="img" aria-label={label} />;
}
