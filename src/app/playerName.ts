/**
 * The name the player gives at the start (9.15). The Manager and the people in the story call the player by it.
 * It is kept in the browser, like the other progress, and never leaves it.
 */
const KEY = 'query-truck.player-name';

export const MAX_NAME = 16;
export const DEFAULT_NAME = 'Rookie';

/** A name as typed: trimmed, one line, not too long. Empty stays empty. */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
}

export function loadName(): string {
  try {
    return cleanName(localStorage.getItem(KEY) ?? '') || DEFAULT_NAME;
  } catch {
    return DEFAULT_NAME;
  }
}

export function hasName(): boolean {
  try {
    return cleanName(localStorage.getItem(KEY) ?? '') !== '';
  } catch {
    return false;
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(KEY, cleanName(name));
  } catch {
    // Not remembered: the default name is used.
  }
}

/** Put the player's name into a line of text: `{name}` becomes the name. */
export function withName(text: string, name: string): string {
  return text.replace(/\{name\}/g, name);
}
