/**
 * Help cards (owner, 7 Dec 2026): when a new feature opens for the first time (the shop, the database, the map, the look-around
 * console, the Manager's case) a card explains what it is and how it differs from the rest. H opens the card for whatever is on
 * screen at any time, in case the player forgot. English here; Indonesian in locales/id/help.ts (same shape, tested).
 */
import type { Lang } from '../sql-core/feedback';
import { HELP_ID } from './locales/id/help';

export type HelpTopic = 'truck' | 'order' | 'explore' | 'manager' | 'shop' | 'database' | 'days' | 'badges' | 'map';

/** `selector`: the part of the screen this point is about; it is outlined while the rest dims (a step in the walk-through). */
export type HelpItem = { head: string; text: string; selector?: string };
export type HelpText = { icon: string; title: string; intro: string; items: HelpItem[] };

export const HELP_TOPICS: readonly HelpTopic[] = ['truck', 'order', 'explore', 'manager', 'shop', 'database', 'days', 'badges', 'map'];

export const HELP: Record<HelpTopic, HelpText> = {
  truck: {
    icon: '🚚',
    title: 'The truck: what is what',
    intro: 'Every object in the truck holds its own tables of data. Aim the dot at an object and press E to open it.',
    items: [
      { head: 'Tablet', text: 'Today\'s sales and the menu (sales, menu_items). Most customers are answered here.' },
      { head: 'Fridge', text: 'inventory: what is in stock and when it was delivered.' },
      { head: 'Stock shelves', text: 'suppliers: who sells you what, and at what price.' },
      { head: 'Recipe shelf', text: 'recipes with menu_items: which ingredients make each item.' },
      { head: 'Menu board', text: 'menu_items only: names, prices and categories.' },
      { head: 'Computer', text: 'The whole database in one place (key B). The other objects show only their own tables.' },
      { head: 'Phone, calendar, badge board', text: 'The truck shop, your finished days, and your badges.' },
      { head: 'Back door', text: 'The Manager\'s business questions: longer than a customer\'s, and they pay double. He can wait.' },
      { head: 'Keys', text: 'E use · L Data Lens · B database · G hints on or off · H this help · Esc menu.' },
    ],
  },
  order: {
    icon: '📋',
    title: 'The tablet: answering an order',
    intro: 'A customer at the window asked a question. Answer it with SQL on the object that holds the data.',
    items: [
      { head: 'Your task', text: 'What the customer wants, in one line. Everything you write answers it. The number shows which customer of the day this is.', selector: '.console-panel .task' },
      { head: 'Tables', text: 'Only the tables this object may read, with their columns. The button under a table opens a full description and two example rows.', selector: '.console-panel .schema' },
      { head: 'Your answer', text: 'Word cards to tap or drag (drop one between two others to insert it), then fill-in-the-blank, then free typing as you get better.', selector: '.console-panel .block-answer, .console-panel .block-tray, .console-panel .fill-blank, .console-panel .editor' },
      { head: 'Run', text: 'Checks your answer. A green Correct! bar appears at the bottom when it is right; hand the order over to be paid.', selector: '.console-panel .run-button' },
      { head: 'Hints', text: 'Stuck? A hint costs a star. Right on the first run is worth the most.', selector: '.console-panel .hints' },
      { head: 'Not the same as looking around', text: 'This order is graded and pays money and a tip. Opening an object with no order is free practice: nothing is graded.' },
    ],
  },
  explore: {
    icon: '🔍',
    title: 'Look around: free practice',
    intro: 'No customer asked this. Run any query on this object\'s tables to see what the data looks like.',
    items: [
      { head: 'Show a table', text: 'The buttons fill the editor with a ready query for that table.', selector: '.explore-tables' },
      { head: 'How this query works', text: 'Every run is explained line by line, so you learn what each part does.', selector: '.explain-query' },
      { head: 'Nothing is graded', text: 'Nothing is paid and nothing is kept. Experiment: change * to a column name, or LIMIT 10 to LIMIT 3.', selector: '.explore-hint' },
      { head: 'Different from an order', text: 'An order has a task and a check; here you ask your own questions.' },
    ],
  },
  manager: {
    icon: '🧑‍💼',
    title: 'The Manager\'s case',
    intro: 'A business question, not a customer order. Think like an analyst: question, metric, pattern, opportunity, action.',
    items: [
      { head: 'Steps', text: 'One question at a time. Run the query, read the result, then pick your conclusion.', selector: '.console-panel .guided-steps' },
      { head: 'Pays more', text: 'A case pays $2.00 a star, double a customer order.' },
      { head: 'Can wait', text: 'Serve your customers first if you like. Choose Not now or Skip talk when he knocks.' },
      { head: 'Different from an order', text: 'You may run several queries and the check is about your conclusion, not one exact query.' },
    ],
  },
  shop: {
    icon: '🛒',
    title: 'The truck shop',
    intro: 'Spend your money on upgrades. The truck changes when you buy one.',
    items: [
      { head: 'Tabs', text: 'Inside is where you work every day. Kitchen and Equipment are the tools. Outside is what customers see.', selector: '.shop-tabs' },
      { head: 'Cards', text: 'Each card has a picture, what it does, its level (the dots) and its price. A red dot on a tab means you can afford something there.', selector: '.shop-item' },
      { head: 'Buy or Put on', text: 'Buying keeps the item for good. You can put any item you own back on the truck, even an older one.', selector: '.shop-buy' },
      { head: 'Your money', text: 'Your cash is in the top-left corner, as everywhere. Better days and happy customers earn more.', selector: '.shop-cash' },
    ],
  },
  database: {
    icon: '🗄️',
    title: 'The database',
    intro: 'Every table in one list: its columns, its rows, and which object holds it.',
    items: [
      { head: 'Pick a table', text: 'See its columns and types, and example rows. Open it to run queries on it.', selector: '.dbb-side' },
      { head: 'Stars', text: 'A star marks the tables the current order needs.' },
      { head: 'Different from the Data Lens', text: 'The lens (L) shows each object\'s tables where they stand; this list shows all of them at once.' },
    ],
  },
  days: {
    icon: '📅',
    title: 'Your days',
    intro: 'Every finished day, with how it went.',
    items: [
      { head: 'Practise a day', text: 'Play a finished day again. Practice pays nothing and keeps nothing, so try anything.', selector: '.days-list' },
      { head: 'Weeks', text: 'Each week adds new SQL ideas. Old ideas come back when you need practice.' },
    ],
  },
  badges: {
    icon: '🏅',
    title: 'Badges',
    intro: 'Rewards for things you do in the game.',
    items: [
      { head: 'Locked badges', text: 'A dim badge shows what to do to earn it.', selector: '.shop-items' },
      { head: 'Easter eggs', text: 'Some badges are secrets. Try odd queries.' },
    ],
  },
  map: {
    icon: '🗺️',
    title: 'The map',
    intro: 'Choose where the truck parks today.',
    items: [
      { head: 'Pay', text: 'Busier places pay more for every order. Town events add to it.', selector: '.map-board' },
      { head: 'New places', text: 'More places open as the days go by.', selector: '.map-pins' },
    ],
  },
};

/** The card for a topic. The Indonesian text keeps the English selectors (same points, same order). */
export const helpFor = (lang: Lang): Record<HelpTopic, HelpText> => {
  if (lang !== 'id') return HELP;
  const out = {} as Record<HelpTopic, HelpText>;
  for (const topic of HELP_TOPICS) out[topic] = { ...HELP_ID[topic], items: HELP_ID[topic].items.map((item, i) => ({ ...item, selector: HELP[topic].items[i]?.selector })) };
  return out;
};

/** A topic with at least one part to point at is walked through step by step on the real screen; the rest is one card. */
export const hasSpots = (topic: HelpTopic): boolean => HELP[topic].items.some((i) => i.selector);

const KEY = 'qt-help-seen';

/** The topics already shown on their own (so each pops up once). */
export function helpSeen(): HelpTopic[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? (raw.filter((x) => HELP_TOPICS.includes(x as HelpTopic)) as HelpTopic[]) : [];
  } catch {
    return [];
  }
}

export function markHelpSeen(topic: HelpTopic): void {
  try {
    const seen = new Set(helpSeen());
    seen.add(topic);
    localStorage.setItem(KEY, JSON.stringify([...seen]));
  } catch {
    // The card may show again next time.
  }
}

/** Which topics open by themselves the first time: every feature except the plain truck (its own tour covers that). */
export const AUTO_HELP: readonly HelpTopic[] = ['order', 'explore', 'manager', 'shop', 'database', 'days', 'badges', 'map'];
