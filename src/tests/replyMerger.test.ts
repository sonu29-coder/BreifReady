import { describe, expect, it } from 'vitest';
import { PPT_EXAMPLE_REQUEST, SAMPLE_CLIENT_REPLY } from '../config/examples.ts';
import { buildBriefFromRequest } from '../lib/briefBuilder.ts';
import {
  applyClientReplyToBrief,
  previewClientReply,
  removeClientReplyFromBrief,
} from '../lib/replyMerger.ts';
import { BriefProjectSchema } from '../lib/schemaValidator.ts';

describe('replyMerger', () => {
  it('previews and applies a reply directly to the same brief with verified quotes', () => {
    const { brief } = buildBriefFromRequest(
      PPT_EXAMPLE_REQUEST.text,
      PPT_EXAMPLE_REQUEST.title
    );

    const preview = previewClientReply(brief, SAMPLE_CLIENT_REPLY);
    expect(preview.replyLabel).toBe('Reply #1');
    expect(preview.changes.length).toBeGreaterThanOrEqual(5);

    const { updatedBrief, appliedChanges } = applyClientReplyToBrief(
      brief,
      SAMPLE_CLIENT_REPLY
    );

    expect(appliedChanges).toBe(preview.changes.length);
    expect(updatedBrief.id).toBe(brief.id); // Same brief updated in place!
    expect(updatedBrief.replies).toHaveLength(1);
    expect(updatedBrief.replies[0].label).toBe('Reply #1');
    expect(updatedBrief.humanReviewed).toBe(false);
    expect(BriefProjectSchema.safeParse(updatedBrief).success).toBe(true);

    // Every newly CONFIRMED item must match an exact quote in Reply #1
    for (const req of updatedBrief.requirements) {
      if (req.status === 'CONFIRMED' && req.sourceLabel === 'Reply #1') {
        expect(req.quoteVerified).toBe(true);
        expect(SAMPLE_CLIENT_REPLY.includes(req.sourceQuote!)).toBe(true);
      }
    }

    const pages = updatedBrief.requirements.find((r) => r.category === 'pages')!;
    const budget = updatedBrief.requirements.find((r) => r.category === 'budget')!;
    const timeline = updatedBrief.requirements.find((r) => r.category === 'timeline')!;
    expect(pages.status).toBe('CONFIRMED');
    expect(budget.status).toBe('CONFIRMED');
    expect(timeline.status).toBe('CONFIRMED');
  });

  it('detects new contradictions introduced by a follow-up reply', () => {
    const { brief } = buildBriefFromRequest(
      'Build a 5-page website by 15 February 2027 with budget $1,500.',
      'Initial'
    );
    expect(brief.contradictions).toHaveLength(0);

    const { updatedBrief, newContradictions } = applyClientReplyToBrief(
      brief,
      'Actually we need 10 pages by 25 March 2027 with budget $3,500.'
    );

    expect(newContradictions).toBeGreaterThanOrEqual(3);
    expect(updatedBrief.contradictions.some((c) => c.kind === 'deadline_conflict')).toBe(true);
    expect(updatedBrief.contradictions.some((c) => c.kind === 'budget_conflict')).toBe(true);
    expect(updatedBrief.contradictions.some((c) => c.kind === 'page_count_conflict')).toBe(true);
  });

  it('cleanly removes an applied reply and recalculates the brief', () => {
    const { brief } = buildBriefFromRequest(
      PPT_EXAMPLE_REQUEST.text,
      PPT_EXAMPLE_REQUEST.title
    );

    const { updatedBrief } = applyClientReplyToBrief(brief, SAMPLE_CLIENT_REPLY);
    expect(updatedBrief.replies).toHaveLength(1);
    expect(updatedBrief.requirements.find((r) => r.category === 'budget')?.status).toBe(
      'CONFIRMED'
    );

    const reverted = removeClientReplyFromBrief(updatedBrief, updatedBrief.replies[0].id);
    expect(reverted.replies).toHaveLength(0);
    expect(reverted.requirements.find((r) => r.category === 'budget')?.status).toBe('MISSING');
    expect(reverted.activityLog.some((e) => e.message.includes('removed'))).toBe(true);
    expect(BriefProjectSchema.safeParse(reverted).success).toBe(true);
  });
});
