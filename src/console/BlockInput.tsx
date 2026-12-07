import { useRef, useState } from "react";
import { insertAt, nearestGap } from "./blockMoves";
import type { UiText } from "../i18n";

type Props = {
  /** Every block offered, in display order (may include distractors). */
  blocks: string[];
  /** Called with the query built so far (blocks joined by spaces). */
  onChange: (sql: string) => void;
  t: UiText;
};

/** A drag in progress: which card, where the pointer is, how wide the card is (the gap opens to this width). */
type Drag = { block: number; x: number; y: number; width: number };

/**
 * Build a query from word blocks (Chapter 0).
 * Tap a block in the tray to add it; tap a placed block to send it back. Or drag: one pointer-based drag for mouse, touch and pen
 * (owner, 7 Dec 2026: the browser's own drag image was ugly and the cards did not react). While a card is dragged over the answer
 * the cards open a gap of exactly its width by sliding sideways, the lifted card leaves a smooth hole behind, and a dropped card
 * pops into place. Dropping outside the answer sends a placed card back to the tray.
 */
export function BlockInput({ blocks, onChange, t }: Props) {
  // Indexes into `blocks`, in the order the player placed them.
  const [placed, setPlaced] = useState<number[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  // The gap the card would drop into, counted among the cards that stay (the dragged one is not counted).
  const [gap, setGap] = useState<number | null>(null);
  const [popped, setPopped] = useState<number | null>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; block: number; x: number; y: number; width: number; moved: boolean } | null>(null);
  const lastGapAt = useRef({ x: 0, y: 0 });
  const suppressClick = useRef(false);

  const rest = (without: number | null) => placed.filter((b) => b !== without);

  /** The gap nearest to the pointer among the cards that stay put. */
  const gapAtPoint = (x: number, y: number, without: number): number => {
    const cards = Array.from(answerRef.current?.querySelectorAll<HTMLElement>(".block-placed") ?? []).filter((c) => Number(c.dataset.block) !== without);
    return nearestGap(cards.map((c) => c.getBoundingClientRect()), x, y);
  };
  const insideAnswer = (x: number, y: number) => {
    const r = answerRef.current?.getBoundingClientRect();
    return !!r && x >= r.left - 14 && x <= r.right + 14 && y >= r.top - 14 && y <= r.bottom + 14;
  };

  function update(next: number[], justPlaced: number | null = null) {
    setPlaced(next);
    setPopped(justPlaced);
    onChange(next.map((i) => blocks[i]).join(" "));
  }

  const dragProps = (block: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      press.current = { id: e.pointerId, block, x: e.clientX, y: e.clientY, width: e.currentTarget.getBoundingClientRect().width, moved: false };
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const d = press.current;
      if (!d || d.id !== e.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      if (!d.moved) {
        e.currentTarget.setPointerCapture(e.pointerId);
        lastGapAt.current = { x: e.clientX, y: e.clientY };
      }
      d.moved = true;
      setDrag({ block, x: e.clientX, y: e.clientY, width: d.width });
      if (!insideAnswer(e.clientX, e.clientY)) return setGap(null);
      const next = gapAtPoint(e.clientX, e.clientY, block);
      // The cards slide while the gap opens: change the gap only after the pointer has really moved, so it cannot flicker.
      if (gap === null || (next !== gap && Math.hypot(e.clientX - lastGapAt.current.x, e.clientY - lastGapAt.current.y) > 10)) {
        lastGapAt.current = { x: e.clientX, y: e.clientY };
        setGap(next);
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      const d = press.current;
      if (!d || d.id !== e.pointerId) return;
      press.current = null;
      if (!d.moved) return;
      suppressClick.current = true;
      window.setTimeout(() => (suppressClick.current = false), 400);
      const target = gap;
      setDrag(null);
      setGap(null);
      if (insideAnswer(e.clientX, e.clientY)) update(insertAt(rest(block), block, target ?? gapAtPoint(e.clientX, e.clientY, block)), block);
      else if (placed.includes(block)) update(rest(block));
    },
    onPointerCancel: () => {
      press.current = null;
      setDrag(null);
      setGap(null);
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (suppressClick.current) {
        suppressClick.current = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
  });

  // The answer box: a gap before every card that stays, and one at the end. The open one is as wide as the dragged card.
  let stay = 0;
  const gapSpan = (at: number) => (
    <span key={`gap-${at}`} className={drag && gap === at ? "block-gap block-gap-on" : "block-gap"} aria-hidden="true" />
  );

  return (
    <div className="blocks">
      <div
        className={drag ? "block-answer block-answer-dragging" : "block-answer"}
        aria-label={t.blocksAnswer}
        ref={answerRef}
        style={drag ? ({ "--gap-w": `${drag.width}px` } as React.CSSProperties) : undefined}
      >
        {placed.length === 0 && <span className="block-placeholder">{t.blocksEmpty}</span>}
        {placed.length === 0 && drag && gap !== null && gapSpan(0)}
        {placed.map((blockIndex, position) => {
          const lifted = drag?.block === blockIndex;
          const slotGap = lifted ? null : gapSpan(stay);
          if (!lifted) stay++;
          return (
            <span key={blockIndex} className={lifted ? "block-slot block-slot-lifted" : "block-slot"}>
              {slotGap}
              <button
                className={popped === blockIndex ? "block block-placed block-pop" : "block block-placed"}
                data-block={blockIndex}
                {...dragProps(blockIndex)}
                onClick={() => update(placed.filter((_, p) => p !== position))}
              >
                {blocks[blockIndex]}
              </button>
            </span>
          );
        })}
        {placed.length > 0 && gapSpan(stay)}
      </div>

      <div className="block-tray" aria-label={t.blocksTray}>
        {blocks.map((block, i) => {
          const used = placed.includes(i);
          return (
            <button
              key={i}
              className={drag?.block === i ? "block block-dragging" : "block"}
              disabled={used}
              {...dragProps(i)}
              onClick={() => update([...placed, i], i)}
            >
              {block}
            </button>
          );
        })}
      </div>

      <div className="block-footer">
        <span className="shortcut">{t.blocksHelp}</span>
        {placed.length > 0 && (
          <button className="link-button" onClick={() => update([])}>
            {t.blocksClear}
          </button>
        )}
      </div>
      {drag && (
        <span className="block block-ghost" style={{ left: drag.x, top: drag.y }}>
          {blocks[drag.block]}
        </span>
      )}
    </div>
  );
}
