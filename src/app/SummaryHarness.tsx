import { DaySummary } from './DaySummary';
import { ui } from '../i18n';
import { nextDay } from '../sql-core/truck/repetition';

/** The end-of-day summary on its own, with a made-up day (`?harness=summary`), for looking at it in a browser. */
export function SummaryHarness() {
  const day = nextDay([]);
  const played = { ...day, served: day.orders.slice(0, 5).map((id, i) => ({ orderId: id, at: 600 + i * 40, tip: i % 2 ? 0.5 : 1, stars: 3 - (i % 2), secs: 28 + i * 13, left: 0.8 - i * 0.1 })), missed: day.orders.slice(5, 7), manager: { stars: 2, secs: 215 } };
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <DaySummary weekLabel="Week 1 · Day 1" db={null} day={played} past={[]} dateLabel="Nov 1" lang="en" t={ui.en} onNewDay={() => undefined} onReplay={() => undefined} bonuses={[{ id: 'clean', coins: 30 }]} goalText="You can buy Teal mat now! Use the desk phone in the truck." badges={['first-order']} />
    </div>
  );
}
