import { describe, expect, it } from 'vitest';
import { PPT_EXAMPLE_REQUEST } from '../config/examples.ts';
import { buildBriefFromRequest } from '../lib/briefBuilder.ts';
import { computeBriefReadiness } from '../lib/readiness.ts';
import { applyClientReplyToBrief } from '../lib/replyMerger.ts';

describe('readiness', () => {
  it('scores the vague PPT Slide 1 example as low ("Ask before you build")', () => {
    const { brief } = buildBriefFromRequest(
      PPT_EXAMPLE_REQUEST.text,
      PPT_EXAMPLE_REQUEST.title
    );
    const result = computeBriefReadiness(brief);
    expect(result.score).toBeLessThan(25);
    expect(result.level).toBe('low');
    expect(result.label).toBe('Ask before you build');
    expect(result.essentialConfirmed).toBe(0);
  });

  it('scores a detailed consistent request as high readiness', () => {
    const request =
      'Build a 5-page portfolio website with Home, About, Projects, Blog, and Contact pages, a contact form, mobile responsive layout, launched by 15 February 2027, budget $1,500. Client will supply all text and photos. Target audience: small businesses. Done when deployed on our domain and contact form sends emails.';
    const { brief } = buildBriefFromRequest(request, 'Complete Brief');
    const result = computeBriefReadiness(brief);
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.level).toBe('high');
    expect(result.label).toBe('Ready to confirm & build');
    expect(result.conflictPenalty).toBe(0);
  });

  it('penalises readiness when a reply introduces unresolved mixed messages', () => {
    const { brief } = buildBriefFromRequest(
      'Build a 5-page portfolio website by 15 February 2027 with budget $1,500.',
      'Initial'
    );
    const before = computeBriefReadiness(brief);

    const { updatedBrief } = applyClientReplyToBrief(
      brief,
      'Actually make it 12 pages by 30 March 2027 and budget is $4,000.'
    );
    const after = computeBriefReadiness(updatedBrief);

    expect(after.conflictPenalty).toBeGreaterThan(0);
    expect(after.label).toBe('Mixed messages open');
    expect(after.score).toBeLessThanOrEqual(before.score);
  });
});
