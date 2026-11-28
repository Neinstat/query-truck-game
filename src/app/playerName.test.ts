import { describe, expect, it } from 'vitest';
import { cleanName, MAX_NAME, withName } from './playerName';

describe('player name', () => {
  it('is trimmed, one line and not too long', () => {
    expect(cleanName('  Sari  ')).toBe('Sari');
    expect(cleanName('Sari\n  Dewi')).toBe('Sari Dewi');
    expect(cleanName('x'.repeat(40))).toHaveLength(MAX_NAME);
    expect(cleanName('   ')).toBe('');
  });
  it('fills {name} into a line, every time it appears', () => {
    expect(withName('Good morning, {name}. {name}, sit.', 'Sari')).toBe('Good morning, Sari. Sari, sit.');
  });
});
