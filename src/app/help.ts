/**
 * Help cards (owner, 7 Dec 2026): when a new feature opens for the first time (the shop, the database, the map, the look-around
 * console, the Manager's case) a card explains what it is and how it differs from the rest. H opens the card for whatever is on
 * screen at any time, in case the player forgot. English here; Indonesian in locales/id/help.ts (same shape, tested).
 */
import type { Lang } from '../sql-core/feedback';
import { HELP_ID } from './locales/id/help';
import type { Difficulty } from '../sql-core/truck/difficulty';

export type HelpTopic = 'order' | 'explore' | 'manager' | 'shop' | 'database' | 'days' | 'badges' | 'map';

/** `selector`: the part of the screen this point is about; it is outlined while the rest dims (a step in the walk-through). */
export type HelpItem = { head: string; text: string; selector?: string };
export type HelpText = { icon: string; title: string; intro: string; items: HelpItem[] };

export const HELP_TOPICS: readonly HelpTopic[] = ['order', 'explore', 'manager', 'shop', 'database', 'days', 'badges', 'map'];

export const HELP: Record<HelpTopic, HelpText> = {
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
      { head: 'How this query works', text: 'This button shows or hides a small table that explains each part of the query. Turn it on while you learn, off when you do not need it. It remembers your choice.', selector: '.explain-toggle' },
      { head: 'Nothing is graded', text: 'Nothing is paid and nothing is kept. Experiment: change * to a column name, or LIMIT 10 to LIMIT 3.', selector: '.explore-hint' },
      { head: 'Different from an order', text: 'An order has a task and a check; here you ask your own questions.' },
    ],
  },
  manager: {
    icon: '🧑‍💼',
    title: 'The Manager\'s case',
    intro: 'A business question, not a customer order. Think like an analyst: what do I need to find out, and what does the data say?',
    items: [
      { head: 'Questions', text: 'The case has a few questions. Do them in order; a tick shows each one you finished.', selector: '.guided-steps' },
      { head: 'The question', text: 'What the Manager asks, with a short goal below it.', selector: '.guided-question' },
      { head: 'The query', text: 'Part of it is written for you. Fill in the ___ so it fits the question.', selector: '.console-panel .editor' },
      { head: 'Run', text: 'Press Run and read the result table that appears below.', selector: '.run-button' },
      { head: 'Your answer', text: 'Type or pick what the result tells you, then send it. Stuck? A hint costs part of the star.', selector: '.guided-answer' },
      { head: 'Not now, or skip', text: 'Right answers pay $6.00 and 3 XP a star, six times a customer. Skip the case, or let him knock till closing, and you lose $5.00 and 3 XP. He can wait: Not now costs nothing.', selector: '.manager-bar' },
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
    intro: 'Every table on one board, with all its columns and types.',
    items: [
      { head: 'The board', text: 'Drag it to move, use the wheel or the + and − buttons to zoom, and Fit to see everything.', selector: '.dbb-board' },
      { head: 'Stars', text: 'A star and a gold card mark the tables the current order needs.', selector: '.dbb-legend' },
      { head: 'Tables', text: 'Click a table in the list to jump to it. Open rows shows its rows and lets you run queries.', selector: '.dbb-list' },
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

/**
 * What the answer area is, for each way of writing (owner, 11 Dec 2026: a player on cards was told to "fill in the ___"): the help names
 * only what this player will see. `answer` is the order's "Your answer" point, `query` the Manager case's "The query" point, `selector`
 * the part of the screen each way of writing uses.
 */
const WAYS: Record<Difficulty, { selector: string; en: { answer: string; query: string }; id: { answer: string; query: string } }> = {
  cards: {
    selector: '.console-panel .block-answer, .console-panel .block-tray',
    en: {
      answer: 'Word cards to tap or drag (drop one between two others to insert it). Put them in the right order, then press Run.',
      query: 'Build the query from the word cards: tap them, or drag one between two others to insert it.',
    },
    id: {
      answer: 'Kartu kata untuk diketuk atau diseret (taruh di antara dua kartu untuk menyisipkan). Susun dengan urutan yang benar, lalu tekan Run.',
      query: 'Susun query dari kartu kata: ketuk, atau seret satu kartu ke antara dua kartu lain untuk menyisipkan.',
    },
  },
  fill: {
    selector: '.console-panel .fill-blank, .console-panel .editor',
    en: {
      answer: 'The query is half written: type only the missing part into the blank.',
      query: 'Part of it is written for you. Fill in the ___ so it fits the question.',
    },
    id: {
      answer: 'Query-nya setengah jadi: ketik saja bagian yang hilang di tempat kosong.',
      query: 'Sebagian sudah ditulis untukmu. Isi bagian ___ agar sesuai dengan pertanyaan.',
    },
  },
  write: {
    selector: '.console-panel .editor',
    en: {
      answer: 'Write the whole query yourself in the box, then press Run (Ctrl or ⌘ + Enter works too).',
      query: 'Write the whole query yourself in the box so it fits the question.',
    },
    id: {
      answer: 'Tulis seluruh query sendiri di kotak, lalu tekan Run (Ctrl atau ⌘ + Enter juga bisa).',
      query: 'Tulis seluruh query sendiri di kotak agar sesuai dengan pertanyaan.',
    },
  },
  grow: {
    selector: '.console-panel .block-answer, .console-panel .block-tray, .console-panel .fill-blank, .console-panel .editor',
    en: {
      answer: 'It starts as word cards to tap or drag, becomes fill-in-the-blank, then free typing as you get better.',
      query: 'Today it may be word cards, a half-written query or an empty box: build it, fill the blank or write it, so it fits the question.',
    },
    id: {
      answer: 'Mulai dari kartu kata untuk diketuk atau diseret, lalu isi bagian kosong, lalu mengetik bebas seiring kamu makin mahir.',
      query: 'Hari ini bisa berupa kartu kata, query setengah jadi, atau kotak kosong: susun, isi bagian kosong, atau tulis sendiri agar sesuai dengan pertanyaan.',
    },
  },
};

/** The card for a topic. The Indonesian text keeps the English selectors (same points, same order). `difficulty`: the way the player writes (cards, fill-in, typing, grow). */
export const helpFor = (lang: Lang, difficulty: Difficulty = 'grow'): Record<HelpTopic, HelpText> => {
  const out = {} as Record<HelpTopic, HelpText>;
  for (const topic of HELP_TOPICS) {
    const source = lang === 'id' ? HELP_ID[topic] : HELP[topic];
    out[topic] = { ...source, items: source.items.map((item, i) => ({ ...item, selector: HELP[topic].items[i]?.selector })) };
  }
  // The two points that describe the answer area follow the player's way of writing.
  const way = WAYS[difficulty];
  const words = way[lang === 'id' ? 'id' : 'en'];
  out.order.items = out.order.items.map((item) => (item.head === 'Your answer' || item.head === 'Jawabanmu' ? { ...item, text: words.answer, selector: way.selector } : item));
  out.manager.items = out.manager.items.map((item) => (item.head === 'The query' || item.head === 'Query-nya' ? { ...item, text: words.query, selector: way.selector } : item));
  return out;
};

/** Whether a topic points at real parts of the screen (every one does; the help only exists inside a feature, never in the plain truck). */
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

/** Forget which topics were shown, so every feature explains itself again (a first day started over, or all progress reset). */
export function clearHelpSeen(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to forget.
  }
}

/** Which topics open by themselves the first time: every feature. */
export const AUTO_HELP: readonly HelpTopic[] = ['order', 'explore', 'manager', 'shop', 'database', 'days', 'badges', 'map'];
