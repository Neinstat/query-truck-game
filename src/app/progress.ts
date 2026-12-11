/** Every key the game saves in this browser (wiped by "Reset all progress"). The `qt-` ones are the explanations already shown and the display choices: a reset game must teach again (owner, 10 Dec 2026). */
export function savedKeys(): string[] {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith('query-truck.') || k.startsWith('sql-valley.') || k.startsWith('qt-'));
  } catch {
    return [];
  }
}

/** Forget everything saved by the game and start again from the title screen. */
export function resetAllProgress(): void {
  try {
    for (const k of savedKeys()) localStorage.removeItem(k);
    sessionStorage.clear();
  } catch {
    // Nothing to forget.
  }
  window.location.reload();
}
