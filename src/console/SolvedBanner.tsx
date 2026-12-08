import { useEffect, useRef } from 'react';

/**
 * "Correct!" that cannot be missed (owner, 4 Dec 2026: after a right answer it was unclear whether it had passed, the message sat
 * below the fold). It scrolls itself into view once and then stays pinned to the bottom edge of the console while the result
 * table is read.
 */
export function SolvedBanner({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  return (
    <p ref={ref} className="feedback feedback-correct solved-banner" role="status">
      <span className="solved-banner-tick" aria-hidden="true">✓</span> {text}
    </p>
  );
}
