import { describe, expect, it } from 'vitest';
import { enforceNoVagueConfirmed } from '../lib/vagueGuard.ts';
import type { RequirementItem } from '../types/brief.ts';

function makeReq(
  category: RequirementItem['category'],
  sourceQuote: string
): RequirementItem {
  return {
    id: `req-${category}`,
    category,
    label: category,
    statement: sourceQuote,
    status: 'CONFIRMED',
    sourceQuote,
    quoteSpan: { start: 0, end: sourceQuote.length, quote: sourceQuote },
    quoteVerified: true,
    validationNote: null,
    isManuallyEdited: false,
  };
}

describe('vagueGuard', () => {
  it('downgrades bare generic nouns and fuzzy words from CONFIRMED to UNCLEAR', () => {
    const items = [
      makeReq('platform', 'website'),
      makeReq('goal', 'Build a modern website'),
      makeReq('timeline', 'quickly'),
      makeReq('budget', 'affordable budget'),
    ];
    const { requirements, vagueDowngradedCount } = enforceNoVagueConfirmed(items);

    expect(vagueDowngradedCount).toBe(4);
    for (const req of requirements) {
      expect(req.status).toBe('UNCLEAR');
      expect(req.originalStatus).toBe('CONFIRMED');
      expect(req.validationNote).toContain('Downgraded from CONFIRMED to UNCLEAR');
    }
  });

  it('keeps concrete specific requirements CONFIRMED', () => {
    const items = [
      makeReq('goal', 'Build a 5-page portfolio website'),
      makeReq('timeline', 'by 15 February 2027'),
      makeReq('budget', '$1,500 budget'),
      makeReq('features', 'contact form and search bar'),
    ];
    const { requirements, vagueDowngradedCount } = enforceNoVagueConfirmed(items);

    expect(vagueDowngradedCount).toBe(0);
    for (const req of requirements) {
      expect(req.status).toBe('CONFIRMED');
    }
  });

  it('keeps concrete timeline/budget even if paired with an urgency or cost adjective', () => {
    const items = [
      makeReq('timeline', 'fast launch by 15 February 2027'),
      makeReq('budget', 'affordable at $1,500'),
    ];
    const { requirements, vagueDowngradedCount } = enforceNoVagueConfirmed(items);

    expect(vagueDowngradedCount).toBe(0);
    expect(requirements[0].status).toBe('CONFIRMED');
    expect(requirements[1].status).toBe('CONFIRMED');
  });
});
