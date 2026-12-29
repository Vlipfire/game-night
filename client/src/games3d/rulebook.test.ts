import { describe, expect, it } from 'vitest';
import { getDynamicRulebook } from './rulebook';

describe('Dynamic rulebook', () => {
  it('shifts Settlers rules for each edition', () => {
    const voyage = getDynamicRulebook({ gameId: 'settlers', settlersEdition: 'voyage' });
    expect(voyage.modeLabel).toContain('Open Seas');
    expect(voyage.sections[0].rules.some((r) => r.includes('Ships'))).toBe(true);

    const knights = getDynamicRulebook({ gameId: 'settlers', settlersEdition: 'knights', hasBots: true });
    expect(knights.sections[0].rules.some((r) => r.includes('Raiders'))).toBe(true);
    expect(knights.sections.some((s) => s.badge === 'Bot Active')).toBe(true);
  });

  it('shifts Codenames, TTR, and Tycoon rules by active mode and toggles', () => {
    const duet = getDynamicRulebook({ gameId: 'codenames', codenamesMode: 'duet' });
    expect(duet.modeLabel).toContain('Duet');
    expect(duet.sections[0].rules.some((r) => r.includes('Sudden Death'))).toBe(true);

    const classic = getDynamicRulebook({ gameId: 'codenames', codenamesMode: 'classic' });
    expect(classic.modeLabel).toContain('Classic');
    expect(classic.sections[0].rules.some((r) => r.includes('9 hidden agents'))).toBe(true);

    const ttr = getDynamicRulebook({ gameId: 'ttr', ttrEdition: 'europe', shortHaul: true });
    expect(ttr.modeLabel).toContain('Short Haul');
    expect(ttr.sections.some((s) => s.heading.includes('Europe'))).toBe(true);

    const beach = getDynamicRulebook({
      gameId: 'tycoon',
      tycoonTheme: 'beach',
      freeParkingJackpot: true,
      speedDeal: true,
    });
    expect(beach.title).toBe('BEACH TYCOON');
    expect(beach.sections[0].badge).toBe('Jackpot ON');
    expect(beach.sections[0].rules.some((r) => r.includes('Speed Deal'))).toBe(true);
  });
});
