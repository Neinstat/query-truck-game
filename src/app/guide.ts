/**
 * How to play (docs/GAME_DESIGN.md §4, §7; shortened and brought up to date 3 Dec 2026): the guide opened from the pause menu, the title screen, or
 * the book on the truck's back counter. English here; Indonesian in locales/id/guide.ts (same
 * shape, tested). Table names stay in English.
 */
import type { Lang } from '../sql-core/feedback';
import type { TruckObjectId } from '../sql-core/truck/objects';
import { GUIDE_ID } from './locales/id/guide';

export type GuideItem = {
  icon: string;
  name: string;
  /** The truck object it shows: its picture (from the game) and its stop on the truck tour. */
  object?: TruckObjectId;
  /** Where it is in the truck. */
  where?: string;
  tables?: string[];
  text: string;
  /** A question a customer might ask that is answered here. */
  example?: string;
};
/** One way of playing (computer or phone): rows of keys (or touches) and what they do. */
export type ControlGroup = { title: string; rows: { keys: string[]; combo?: boolean; text: string }[] };
export type GuidePage = { id: string; icon: string; title: string; paragraphs: string[]; items?: GuideItem[]; controls?: ControlGroup[] };

export const GUIDE: readonly GuidePage[] = [
  {
    id: 'job',
    icon: '🚚',
    title: 'Your job',
    paragraphs: [
      'You run Query Truck, your grandpa\'s coffee truck. It parks somewhere new in the city every day and is open from 10:00 to 17:00.',
      'Customers queue at the window and ask about the menu, the stock or the recipes. Find the answer with SQL, and the answer is their order.',
      'Writing SQL is never timed: the clock stops while a console or a menu is open. Waiting customers get impatient (😊, 😐, 😠), and quick service earns bigger tips. You cannot lose.',
    ],
  },
  {
    id: 'controls',
    icon: '🎮',
    title: 'Controls',
    paragraphs: ['Aim the dot in the middle of the screen at something to use it.'],
    controls: [
      {
        title: 'Computer',
        rows: [
          { keys: ['W', 'A', 'S', 'D'], text: 'Walk (arrow keys work too)' },
          { keys: ['Mouse'], text: 'Look around (click the picture first if the mouse is free)' },
          { keys: ['E'], text: 'Use what the dot points at (or click). On the back door: open it to step out and look at the truck' },
          { keys: ['B'], text: 'The database: every table in one place' },
          { keys: ['G'], text: 'Hints on or off: white outline, arrow and label' },
          { keys: ['J'], text: 'The SQL journal: every lesson by week, open or locked. Windows have a Lessons button too' },
          { keys: ['H'], text: 'Help for the window you have open (tablet, look-around, Manager, shop, database, days, badges, map). Each has a ? button too. Not in the plain truck' },
          { keys: ['Esc'], text: 'Menu. Also closes a window and frees the mouse' },
          { keys: ['Enter'], text: 'Carry on: in the menu, talks and help steps (arrows move through help)' },
          { keys: ['Ctrl', 'Enter'], combo: true, text: 'Run the query you typed (⌘ on a Mac)' },
        ],
      },
      {
        title: 'Phone and tablet',
        rows: [
          { keys: ['Drag'], text: 'Drag on the picture to look around' },
          { keys: ['Stick'], text: 'Walk with the round stick' },
          { keys: ['Use'], text: 'Use what the dot points at' },
          { keys: ['Menu'], text: 'The button in the corner opens the menu' },
          { keys: ['?'], text: 'In every window: its help, step by step' },
          { keys: ['Move'], text: 'Menu, Settings, Adjust touch controls: drag the stick and buttons where your thumbs rest, and change their size' },
        ],
      },
    ],
  },
  {
    id: 'truck',
    icon: '🧭',
    title: 'The truck',
    paragraphs: [
      'Each object in the truck holds one part of the company\'s data and sees only its own tables, like a real company.',
      'The speech bubble tells you where to answer, for example "Answer at the fridge". Walk there, aim and use it. The tour shows every object.',
    ],
    items: [
      {
        icon: '🪟',
        object: 'shutter-lever',
        name: 'Window shutter',
        where: 'Front wall, left of the window',
        text: 'A day starts with the window shut. Pull the lever to open the shop; pull it again to close up early.',
      },
      {
        icon: '📱',
        object: 'tablet',
        name: 'Order station',
        where: 'Front counter, right of the window',
        tables: ['menu_items', 'sales', 'customers'],
        text: 'Where you answer most customers: the menu, every sale, and the loyalty customers.',
        example: '"Anything under $3?"',
      },
      {
        icon: '🖥️',
        object: 'database',
        name: 'Computer',
        where: 'Front counter, right of the order station',
        text: 'The whole database in one place. Read the tables, columns and rows, or run your own query. Nothing here can break.',
      },
      {
        icon: '📌',
        object: 'badge-board',
        name: 'Pinboard',
        where: 'Front wall, right of the window',
        text: 'Your badges and the secrets you have found.',
      },
      {
        icon: '🚪',
        object: 'back-door',
        name: 'Back door',
        where: 'Right end of the truck',
        text: 'On Fridays, around 13:30, The Manager knocks and wants numbers. Investigate with queries, pin 📌 the results that prove each answer, then reply.',
        example: '"How much revenue did we make today?"',
      },
      {
        icon: '💡',
        object: 'switch-inside',
        name: 'Lamp switch',
        where: 'End wall, left rocker beside the back door',
        text: 'The ceiling lamps, on or off.',
      },
      {
        icon: '🔆',
        object: 'switch-outside',
        name: 'Outdoor light switch',
        where: 'End wall, right rocker beside the back door',
        text: 'The lights outside. They also come on by themselves in the dark and in rain.',
      },
      {
        icon: '📅',
        object: 'calendar',
        name: 'Calendar',
        where: 'Back wall, right of the recipe binders',
        text: 'Every day so far: practise an old day or start today again.',
      },
      {
        icon: '☎️',
        object: 'phone',
        name: 'Phone',
        where: 'Back counter, right of the guide book',
        text: 'The truck shop: spend your money on upgrades.',
      },
      {
        icon: '📚',
        object: 'recipe-shelf',
        name: 'Recipe binders',
        where: 'Back wall, on the right',
        tables: ['recipes', 'menu_items'],
        text: 'What goes into each menu item, with amounts and units.',
        example: '"How much milk is in each drink?"',
      },
      {
        icon: '📋',
        object: 'menu-board',
        name: 'Menu board',
        where: 'Back wall, in the middle',
        tables: ['menu_items'],
        text: 'Practise freely here. Nothing you run is graded and nobody is waiting.',
      },
      {
        icon: '📖',
        object: 'guide-book',
        name: 'Guide book',
        where: 'Back counter, under the menu board',
        text: 'Opens this guide again.',
      },
      {
        icon: '📻',
        object: 'radio',
        name: 'Radio',
        where: 'Back counter, next to the coffee machine',
        text: 'Change the music, or turn it off.',
      },
      {
        icon: '📦',
        object: 'stock-shelves',
        name: 'Stock shelves',
        where: 'Left end of the truck, back',
        tables: ['suppliers'],
        text: 'Who supplies each product and when they deliver.',
        example: '"Who brings your milk, and when?"',
      },
      {
        icon: '🧊',
        object: 'fridge',
        name: 'Fridge',
        where: 'Left end of the truck, front',
        tables: ['inventory'],
        text: 'Deliveries, amounts, and when an item ran out.',
        example: '"Do you still have oat milk?"',
      },
    ],
  },
  {
    id: 'database',
    icon: '🗄️',
    title: 'The database',
    paragraphs: [
      'Press B, or use the computer on the front counter: every table with its columns, types and rows.',
      'Tables the current order needs are marked ★.',
    ],
  },
  {
    id: 'sql',
    icon: '✍️',
    title: 'Writing SQL',
    paragraphs: [
      'A new idea comes with a lesson card. Open it again from any order.',
      'Always end your query with a semicolon ;',
      'Each order has three hints. Stars: ⭐⭐⭐ no hints and no wrong runs, ⭐⭐ no hints, ⭐ correct.',
      'You choose how much to write: Easy (word cards), Medium (fill in the gaps), Hard (write it yourself) or Adaptive (it grows with you). Change it any time in Settings.',
    ],
  },
  {
    id: 'days',
    icon: '📅',
    title: 'Days and weeks',
    paragraphs: [
      'The game runs in six weeks of five working days, and each week teaches one part of SQL. At closing time you see your orders, revenue, tips and stars. Concepts you struggled with come back soon.',
      'The Manager visits on Fridays, the last day of each week, once you have learned something. In weeks 2 to 5 he brings a big case. Week 6 ends with the Analysis Case, October Sales Dropped. After that the days carry on in free mode, as long as you like.',
      'A case is long and hard, so it pays well: $6.00 and 3 XP a star. Skip it, or let him knock until closing, and you lose $5.00 and 3 XP. Not now costs nothing.',
    ],
  },
];

export const guideFor = (lang: Lang): readonly GuidePage[] => (lang === 'id' ? GUIDE_ID : GUIDE);
