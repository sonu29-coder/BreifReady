import { describe, expect, it } from 'vitest';
import {
  enforceNoQuoteNoConfirmed,
  findExactQuoteSpan,
  verifyQuoteMatch,
} from '../lib/quoteValidator.ts';
import type { RequirementItem } from '../types/brief.ts';

describe('quoteValidator', () => {
  const sample = 'Build a modern website quickly.';

  it('finds exact verbatim quote span with accurate character offsets', () => {
    const span = findExactQuoteSpan(sample, 'modern website');
    expect(span).not.toBeNull();
    expect(span).toEqual({
      start: 8,
      end: 22,
      quote: 'modern website',
    });
    expect(sample.slice(span!.start, span!.end)).toBe('modern website');
  });

  it('rejects paraphrased or wrong-case quotes', () => {
    expect(findExactQuoteSpan(sample, 'Modern website')).toBeNull();
    expect(findExactQuoteSpan(sample, 'modern web site')).toBeNull();
    expect(verifyQuoteMatch(sample, 'build quickly').verified).toBe(false);
  });

  it('rejects empty or null quotes', () => {
    expect(verifyQuoteMatch(sample, '').verified).toBe(false);
    expect(verifyQuoteMatch(sample, '   ').verified).toBe(false);
    expect(verifyQuoteMatch(sample, null).verified).toBe(false);
  });

  it('downgrades CONFIRMED items without a verified quote to UNCLEAR', () => {
    const items: RequirementItem[] = [
      {
        id: 'req-goal',
        category: 'goal',
        label: 'Project Goal & Scope',
        statement: 'Build a modern website',
        status: 'CONFIRMED',
        sourceQuote: 'Build a modern website',
        quoteSpan: { start: 0, end: 22, quote: 'Build a modern website' },
        quoteVerified: true,
        validationNote: null,
        isManuallyEdited: false,
      },
      {
        id: 'req-budget',
        category: 'budget',
        label: 'Budget',
        statement: '$5,000 fixed budget',
        status: 'CONFIRMED',
        sourceQuote: '$5,000 fixed budget',
        quoteSpan: null,
        quoteVerified: true,
        validationNote: null,
        isManuallyEdited: false,
      },
      {
        id: 'req-pages',
        category: 'pages',
        label: 'Pages / Screens',
        statement: 'Five pages including pricing',
        status: 'CONFIRMED',
        sourceQuote: null,
        quoteSpan: null,
        quoteVerified: false,
        validationNote: null,
        isManuallyEdited: false,
      },
    ];

    const result = enforceNoQuoteNoConfirmed(sample, items);
    expect(result.downgradedCount).toBe(2);

    const goal = result.requirements.find((r) => r.id === 'req-goal')!;
    expect(goal.status).toBe('CONFIRMED');
    expect(goal.quoteVerified).toBe(true);

    const budget = result.requirements.find((r) => r.id === 'req-budget')!;
    expect(budget.status).toBe('UNCLEAR');
    expect(budget.originalStatus).toBe('CONFIRMED');
    expect(budget.quoteVerified).toBe(false);
    expect(budget.validationNote).toContain('Downgraded from CONFIRMED to UNCLEAR');

    const pages = result.requirements.find((r) => r.id === 'req-pages')!;
    expect(pages.status).toBe('UNCLEAR');
    expect(pages.quoteVerified).toBe(false);
  });

  it('rejects a span whose offsets do not slice to the exact quote', () => {
    const check = verifyQuoteMatch(sample, 'modern', {
      start: 0,
      end: 6,
      quote: 'modern',
    });
    // Should fall back to finding the real exact location at index 8..14
    expect(check.verified).toBe(true);
    expect(check.span?.start).toBe(8);
    expect(check.span?.end).toBe(14);
    expect(sample.slice(check.span!.start, check.span!.end)).toBe('modern');
  });
});
