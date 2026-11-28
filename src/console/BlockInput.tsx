import { useRef, useState } from "react";
import { dropBlock, nearestGap } from "./blockMoves";
import type { UiText } from "../i18n";

type Props = {
  /** Every block offered, in display order (may include distractors). */
  blocks: string[];
  /** Called with the query built so far (blocks joined by spaces). */
  onChange: (sql: string) => void;
  t: UiText;
};

/**
 * Build a query by tapping word blocks (Chapter 0).
 * Tap a block in the tray to add it; tap a placed block to send it back.
 * Clicks instead of drag-and-drop: works the same with mouse, touch and keyboard.
 */
export function BlockInput({ blocks, onChange, t }: Props) {
  // Indexes into `blocks`, in the order the player placed them.
  const [placed, setPlaced] = useState<number[]>([]);

  // Drag and drop (9.5): a gap lights up while a card is dragged over it; clicking still works.
  const [gap, setGap] = useState<number | null>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  // The whole answer box is the drop target; the gap is worked out from the pointer position.
  const gapAtPoint = (x: number, y: number) => {
    const cards = answerRef.current?.querySelectorAll(".block-placed") ?? [];
    return nearestGap(Array.from(cards, (c) => c.getBoundingClientRect()), x, y);
  };
  const gapAt = (e: React.DragEvent) => gapAtPoint(e.clientX, e.clientY);
  const drop = (e: React.DragEvent) => {
    e.preventDefault();
    const at = gapAt(e);
    setGap(null);
    const block = Number(e.dataTransfer.getData("text/plain"));
    if (Number.isInteger(block) && block >= 0 && block < blocks.length)
      update(dropBlock(placed, block, at));
  };
  const dragStart = (e: React.DragEvent, block: number) => {
    e.dataTransfer.setData("text/plain", String(block));
    e.dataTransfer.effectAllowed = "move";
  };
  const gapProps = (at: number) => ({
    className: gap === at ? "block-gap block-gap-on" : "block-gap",
  });

  // Touch and pen drag (HTML drag-and-drop never fires on touch): a floating copy follows the finger.
  const [ghost, setGhost] = useState<{ block: number; x: number; y: number } | null>(null);
  const touch = useRef<{ id: number; block: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const insideAnswer = (x: number, y: number) => {
    const r = answerRef.current?.getBoundingClientRect();
    return !!r && x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 12 && y <= r.bottom + 12;
  };
  const touchProps = (block: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") return;
      touch.current = { id: e.pointerId, block, x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = touch.current;
      if (!d || d.id !== e.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
      if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
      d.moved = true;
      setGhost({ block, x: e.clientX, y: e.clientY });
      setGap(insideAnswer(e.clientX, e.clientY) ? gapAtPoint(e.clientX, e.clientY) : null);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const d = touch.current;
      if (!d || d.id !== e.pointerId) return;
      touch.current = null;
      if (!d.moved) return;
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 400);
      setGhost(null);
      setGap(null);
      if (insideAnswer(e.clientX, e.clientY)) update(dropBlock(placed, block, gapAtPoint(e.clientX, e.clientY)));
      else if (placed.includes(block)) update(placed.filter((b) => b !== block));
    },
    onPointerCancel: () => {
      touch.current = null;
      setGhost(null);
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

  function update(next: number[]) {
    setPlaced(next);
    onChange(next.map((i) => blocks[i]).join(" "));
  }

  return (
    <div className="blocks">
      <div
        className="block-answer"
        aria-label={t.blocksAnswer}
        ref={answerRef}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          setGap(gapAt(e));
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setGap(null);
        }}
        onDrop={drop}
      >
        {placed.length === 0 && (
          <span className="block-placeholder">{t.blocksEmpty}</span>
        )}
        {placed.map((blockIndex, position) => (
          <span key={blockIndex} className="block-slot">
            <span {...gapProps(position)} aria-hidden="true" />
            <button
              className="block block-placed"
              draggable
              {...touchProps(blockIndex)}
              onDragStart={(e) => dragStart(e, blockIndex)}
              onDragEnd={() => setGap(null)}
              onClick={() => update(placed.filter((_, p) => p !== position))}
            >
              {blocks[blockIndex]}
            </button>
          </span>
        ))}
        {placed.length > 0 && (
          <span {...gapProps(placed.length)} aria-hidden="true" />
        )}
      </div>

      <div className="block-tray" aria-label={t.blocksTray}>
        {blocks.map((block, i) => {
          const used = placed.includes(i);
          return (
            <button
              key={i}
              className="block"
              disabled={used}
              draggable={!used}
              {...touchProps(i)}
              onDragStart={(e) => dragStart(e, i)}
              onClick={() => update([...placed, i])}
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
      {ghost && (
        <span className="block block-ghost" style={{ left: ghost.x, top: ghost.y }}>
          {blocks[ghost.block]}
        </span>
      )}
    </div>
  );
}
