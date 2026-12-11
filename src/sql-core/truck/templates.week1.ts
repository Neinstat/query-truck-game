/**
 * Week 1 · Opening Week order templates (docs/GAME_DESIGN.md §6): `SELECT *`, one column, several
 * columns, and `FROM` at each object of the truck (the menu board, the recipe binders, the
 * fridge). The query is built from word blocks, with a decoy or two. Text is English here;
 * Indonesian lives in locales/id/templates.week1.ts.
 */
import type { StationId } from '../stations';
import type { Params, OrderTemplate, Purchase, TemplateText } from './templates';

const buy = (itemId: number, quantity = 1): Purchase => ({ itemId, quantity });

/** The words of a query as blocks: `SELECT name, price FROM menu_items;` → SELECT name , price FROM menu_items ; */
export function queryTokens(sql: string): string[] {
  return sql.replace(/,/g, ' , ').replace(/;/g, ' ;').split(/\s+/).filter(Boolean);
}

/**
 * The blocks for a query: its words plus the decoys, in a fixed scrambled order (never the
 * answer order, which would give the answer away).
 */
export function blocksFor(sql: string, decoys: readonly string[]): string[] {
  const all = [...queryTokens(sql), ...decoys];
  const key = (b: string, i: number) => [...`${b}${i}`].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5);
  const scrambled = all.map((b, i) => ({ b, k: key(b, i) })).sort((x, y) => x.k - y.k).map((x) => x.b);
  return scrambled.join(' ') === all.join(' ') ? [...scrambled.slice(1), scrambled[0]] : scrambled;
}

/** How customers say a column in a sentence. */
export const COLUMN_WORDS: Record<string, string> = {
  name: 'names',
  category: 'categories',
  price: 'prices',
  cost: 'costs',
  description: 'descriptions',
  item_id: 'item numbers',
  ingredient: 'ingredients',
  amount: 'amounts',
  unit: 'units',
  product: 'products',
  delivery_time: 'delivery times',
};
const words = (columns: string | number) =>
  String(columns)
    .split(/,\s*/)
    .map((c) => COLUMN_WORDS[c] ?? c)
    .join(', ')
    .replace(/, ([^,]*)$/, ' and $1');

type Place = { table: string; station: StationId; others: readonly string[] };
const MENU: Place = { table: 'menu_items', station: 'menu-board', others: ['recipes', 'suppliers'] };
const RECIPES: Place = { table: 'recipes', station: 'recipe-book', others: ['menu_items', 'inventory'] };
const SUPPLIERS: Place = { table: 'suppliers', station: 'stock-ledger', others: ['inventory', 'menu_items'] };

const everything = (id: string, place: Place, lines: TemplateText['lines'], buys: readonly Purchase[][], title: string, success: string): OrderTemplate => ({
  id,
  concept: 'select-all',
  station: place.station,
  variants: buys.map((b, i) => ({ key: String.fromCharCode(97 + i), params: {}, buys: b })),
  solution: () => `SELECT * FROM ${place.table};`,
  input: () => ({ kind: 'blocks', blocks: blocksFor(`SELECT * FROM ${place.table};`, ['name', place.others[0]]) }),
  text: {
    title: () => title,
    lines,
    task: () => `Show every column of every row in the ${place.table} table.`,
    hints: [
      () => `You want the whole ${place.table} table, with nothing left out.`,
      () => 'SELECT, then * for "every column", then FROM and the table name.',
      () => `SELECT * FROM …, which table is it? Look at the tables in the database (B).`,
    ],
    success: () => success,
  },
});

/** One or several columns of a table: the variants say which. */
const columns = (
  id: string,
  concept: 'select-column' | 'select-columns',
  place: Place,
  variants: readonly { key: string; columns: string; decoy: string; buys: readonly Purchase[] }[],
  lines: TemplateText['lines'],
  success: string,
): OrderTemplate => ({
  id,
  concept,
  station: place.station,
  variants: variants.map((v) => ({ key: v.key, params: { columns: v.columns, decoy: v.decoy }, buys: [v.buys[0]] })),
  solution: (p) => `SELECT ${p.columns} FROM ${place.table};`,
  input: (p) => ({
    kind: 'blocks',
    blocks: blocksFor(`SELECT ${p.columns} FROM ${place.table};`, [String(p.decoy), concept === 'select-column' ? ',' : place.others[0]]),
  }),
  text: {
    title: (p) => (concept === 'select-column' ? `Just the ${words(p.columns)}` : `The ${words(p.columns)}`),
    lines,
    task: (p) => `Show only the ${String(p.columns).includes(',') ? 'columns' : 'column'} ${p.columns} from the ${place.table} table.`,
    hints: [
      (p) => `Only ${String(p.columns).includes(',') ? 'these columns' : 'this one column'}, not the whole table.`,
      (p) => (String(p.columns).includes(',') ? 'List the column names after SELECT, with a comma between them.' : 'Put the column name right after SELECT, instead of *.'),
      (p) => `SELECT ${p.columns} FROM …;`,
    ],
    success: () => success,
  },
});

const v = (key: string, cols: string, decoy: string, itemId: number) => ({ key, columns: cols, decoy, buys: [buy(itemId)] });

/** Lines use `p.columns`, spoken as words. */
const say = (...f: ((w: string, p: Params) => string)[]): TemplateText['lines'] => f.map((g) => (p: Params) => g(words(p.columns), p));

export const WEEK1_TEMPLATES: readonly OrderTemplate[] = [
  everything(
    'menu-all',
    MENU,
    [
      () => "I'm new in town. Can I see everything on your menu board, all the details?",
      () => 'Show me the whole menu, every column. I like to know what I am ordering.',
    ],
    [[buy(1)], [buy(2)], [buy(3)]],
    'The Whole Menu',
    'Wow, so much detail. A flat white, please!',
  ),
  everything(
    'recipes-all',
    RECIPES,
    [
      () => 'I am curious how it all gets made. Can I see the whole recipe binder?',
      () => 'My cousin wants to open a truck. May I look at every recipe you have written down?',
    ],
    [[buy(4)], [buy(5)]],
    'The Recipe Binder',
    'So much butter! I will not tell my cousin.',
  ),
  everything(
    'suppliers-all',
    SUPPLIERS,
    [
      () => "I am not really hungry today, but I am curious: what does your supplier supply? Could I see the whole list?",
      () => 'I run a little shop around the corner and I am always looking for new suppliers. Would you mind showing me everything you know about yours?',
    ],
    [[buy(6)], [buy(7)]],
    'Who Supplies Us?',
    'Interesting. Maybe we can swap tips.',
  ),
  columns(
    'menu-column',
    'select-column',
    MENU,
    [
      v('name', 'name', 'price', 1),
      v('category', 'category', 'name', 2),
      v('price', 'price', 'name', 3),
      v('description', 'description', 'name', 4),
    ],
    say(
      (w) => `Hmm, I'm still deciding. That is a lot of columns for my tired brain. Could I see just the ${w}?`,
      (w) => `Everything looks good here! Before I choose, could you show me only the ${w} of what you sell?`,
    ),
    'Much easier to read. Thank you!',
  ),
  columns(
    'recipe-column',
    'select-column',
    RECIPES,
    [v('ingredient', 'ingredient', 'amount', 5), v('unit', 'unit', 'ingredient', 6)],
    say(
      (w) => `I'm trying to cook at home and the ${w} are what I care about. Could you show me just those from your recipes?`,
      (w) => `While I wait, I'm curious about one thing: the ${w} in your recipe binder. Just that one column, if it's not too much trouble?`,
    ),
    'Exactly what I wanted to see.',
  ),
  columns(
    'supplier-column',
    'select-column',
    SUPPLIERS,
    [v('name', 'name', 'product', 7), v('product', 'product', 'name', 8)],
    say(
      (w) => `Random question while I'm here: what are the ${w} on your supplier list? Only that column is fine.`,
      (w) => `I am a little short on time today, but I would love to know the ${w} of your suppliers. Could you show me just that?`,
    ),
    'Short and sweet. Thanks!',
  ),
  columns(
    'menu-columns',
    'select-columns',
    MENU,
    [
      v('name-price', 'name, price', 'cost', 1),
      v('name-category', 'name, category', 'price', 2),
      v('name-cost', 'name, cost', 'price', 3),
      v('name-price-cost', 'name, price, cost', 'category', 4),
    ],
    say(
      (w) => `Everything smells great! Could I see the ${w} on the menu, side by side? Just those columns.`,
      (w) => `I'd like to compare things before I order. Could you show me the ${w} of every item?`,
    ),
    'A tidy little table. Perfect.',
  ),
  columns(
    'recipe-columns',
    'select-columns',
    RECIPES,
    [v('item-ingredient', 'item_id, ingredient', 'amount', 5), v('ingredient-amount-unit', 'ingredient, amount, unit', 'item_id', 6)],
    say(
      (w) => `I'm writing down a few recipes for a friend. From your binder I only need the ${w}. Is that okay?`,
      (w) => `You make this look so easy! Could you list the ${w} from your recipes for me?`,
    ),
    'Now I can cook along at home.',
  ),
  columns(
    'supplier-columns',
    'select-columns',
    SUPPLIERS,
    [v('name-product', 'name, product', 'unit', 7), v('name-delivery', 'name, delivery_time', 'product', 8)],
    say(
      (w) => `I'm putting together a list of good local suppliers. Could you share the ${w} of yours?`,
      (w) => `Not buying anything today, I just wonder who stocks your truck. Could I see the ${w} from your supplier list?`,
    ),
    'Thanks, that goes straight into my notes.',
  ),
];
