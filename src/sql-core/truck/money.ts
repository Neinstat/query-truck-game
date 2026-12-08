/**
 * The game's money (owner, 7 Dec 2026: one currency, dollars). Everything the player earns is worked out in tenths of a dollar
 * (`shop.ts`: a star pays 10 = $1.00, a tip of $0.50 is 5, an upgrade costs 150 = $15.00); this is the one place that turns
 * that number into the text the player reads.
 */
export const cash = (units: number): string => `$${(units / 10).toFixed(2)}`;
