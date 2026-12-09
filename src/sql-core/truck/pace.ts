/**
 * How busy the days are (owner, 8 Dec 2026): the second choice next to *how you write queries* (difficulty.ts).
 * Easy is for beginners and for playing casually: fewer customers who come slowly and wait long. Hard is for people who
 * already know SQL: a busy window and customers who want to be served fast (so moods drop quickly and tips matter).
 */
export type Pace = 'easy' | 'normal' | 'hard';
export const PACES: readonly Pace[] = ['easy', 'normal', 'hard'];

export type PaceRules = {
  /** Customers (orders) a day, planned when a new day starts. */
  orders: number;
  /** Game minutes a customer waits before giving up (the mood follows it: happy, okay, annoyed). */
  patience: number;
  /** Multiplies the time between customers: above 1 they come slower. */
  arrival: number;
};

export const PACE_RULES: Record<Pace, PaceRules> = {
  easy: { orders: 5, patience: 90, arrival: 1.35 },
  normal: { orders: 7, patience: 60, arrival: 1 },
  hard: { orders: 9, patience: 38, arrival: 0.7 },
};

export const DEFAULT_PACE: Pace = 'normal';

export const parsePace = (value: unknown): Pace | undefined => PACES.find((p) => p === value);
