import { describe, expect, it } from 'vitest';
import { detectContradictions } from '../lib/contradictionDetector.ts';

describe('contradictionDetector', () => {
  it('flags conflicting deadlines across original request and reply', () => {
    const conflicts = detectContradictions('Launch by 15 February 2027.', [
      {
        id: 'reply-1',
        label: 'Reply #1',
        text: 'Actually we need it launched by 30 March 2027.',
        receivedAt: new Date().toISOString(),
      },
    ]);

    const hit = conflicts.find((c) => c.kind === 'deadline_conflict');
    expect(hit).toBeDefined();
    expect(hit?.severity).toBe('HIGH');
    expect(hit?.sourceA).toBe('Original Request');
    expect(hit?.sourceB).toBe('Reply #1');
  });

  it('flags conflicting budgets and page counts', () => {
    const conflicts = detectContradictions(
      'Build a 5-page website with budget $1,500.',
      [
        {
          id: 'reply-1',
          label: 'Reply #1',
          text: 'We now need 12 pages and our max budget is $4,000.',
          receivedAt: new Date().toISOString(),
        },
      ]
    );

    expect(conflicts.some((c) => c.kind === 'budget_conflict')).toBe(true);
    expect(conflicts.some((c) => c.kind === 'page_count_conflict')).toBe(true);
  });

  it('flags tight timeline, simplicity, and low-cost tension against complex features', () => {
    const request =
      'Need a simple, cheap website quickly with payments, login, admin panel, and live chat.';
    const conflicts = detectContradictions(request, []);

    expect(conflicts.some((c) => c.kind === 'scope_vs_timeline')).toBe(true);
    expect(conflicts.some((c) => c.kind === 'simplicity_vs_scope')).toBe(true);
    expect(conflicts.some((c) => c.kind === 'budget_vs_scope')).toBe(true);
  });

  it('flags content ownership conflict', () => {
    const conflicts = detectContradictions('We will provide all text and photos.', [
      {
        id: 'reply-1',
        label: 'Reply #1',
        text: 'Actually we need copywriting and logo design from your team.',
        receivedAt: new Date().toISOString(),
      },
    ]);

    expect(conflicts.some((c) => c.kind === 'content_conflict')).toBe(true);
  });

  it('returns zero false contradictions on a consistent brief', () => {
    const request =
      'Build a 5-page portfolio website with a contact form, mobile responsive layout, launched by 15 February 2027, budget $1,500. Client will supply all text and photos.';
    expect(detectContradictions(request, [])).toEqual([]);
  });
});
