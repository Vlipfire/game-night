import { describe, expect, it } from 'vitest';

describe('Property Tycoon playing pieces', () => {
  it('offers six distinct pieces per theme and swaps instead of sharing', async () => {
    const { THEME_TOKENS, chooseToken } = await import('./tycoonTokens');
    for (const set of Object.values(THEME_TOKENS)) expect(new Set(set).size).toBe(6);
    expect(chooseToken(['hat', 'car', 'gem'], 0, 'gem')).toEqual(['gem', 'car', 'hat']);
    expect(chooseToken(['hat', 'car'], 1, 'crown')).toEqual(['hat', 'crown']);
  });
});
