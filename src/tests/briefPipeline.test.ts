import { describe, expect, it } from 'vitest';
import { PPT_EXAMPLE_REQUEST, TO_BE_CONFIRMED } from '../config/examples.ts';
import { buildBriefFromRequest, computeValidationStats } from '../lib/briefBuilder.ts';
import {
  formatBriefJson,
  formatBriefMarkdown,
  formatBriefPlainText,
  formatClientMessage,
  formatQuestionsText,
} from '../lib/exporter.ts';
import { BriefProjectSchema, parseSavedBriefs } from '../lib/schemaValidator.ts';

describe('briefPipeline', () => {
  it('builds a valid BriefProject with prioritised questions and Why we ask', () => {
    const { brief, downgradedCount } = buildBriefFromRequest(
      PPT_EXAMPLE_REQUEST.text,
      PPT_EXAMPLE_REQUEST.title
    );

    expect(downgradedCount).toBe(0);
    expect(BriefProjectSchema.safeParse(brief).success).toBe(true);
    expect(brief.humanReviewed).toBe(false);
    expect(brief.questions.length).toBeGreaterThan(0);

    // Every question includes a non-empty Why we ask explanation
    brief.questions.forEach((q) => {
      expect(q.whyWeAsk.trim().length).toBeGreaterThan(10);
    });

    // Questions are sorted HIGH -> MEDIUM -> LOW
    const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    for (let i = 1; i < brief.questions.length; i += 1) {
      expect(rank[brief.questions[i].priority]).toBeGreaterThanOrEqual(
        rank[brief.questions[i - 1].priority]
      );
    }

    // Checklist tracks all requirement categories
    expect(brief.checklist).toHaveLength(brief.requirements.length);

    const stats = computeValidationStats(brief);
    expect(stats.confirmedCount).toBe(0);
    expect(stats.unclearCount).toBe(2);
    expect(stats.missingCount).toBe(8);
    expect(stats.vagueCount).toBe(2);
    expect(stats.highPriorityQuestionCount).toBeGreaterThanOrEqual(5);
  });

  it('formats Markdown, plain text, questions, and JSON exports cleanly', () => {
    const { brief } = buildBriefFromRequest(PPT_EXAMPLE_REQUEST.text, 'Website Inquiry');

    const md = formatBriefMarkdown(brief);
    expect(md).toContain('# Website Inquiry');
    expect(md).toContain(`## ${TO_BE_CONFIRMED} (Unclear & Missing)`);
    expect(md).toContain('Build a modern website quickly.');
    expect(md).toContain('Pending human review');

    const txt = formatBriefPlainText(brief);
    expect(txt).toContain('Website Inquiry');
    expect(txt).toContain('PRIORITISED CLIENT QUESTIONS');

    const questionsTxt = formatQuestionsText(brief);
    expect(questionsTxt).toContain('Why we ask:');

    const clientMsg = formatClientMessage(brief);
    expect(clientMsg).toContain('Thanks for sharing the details');
    expect(clientMsg).toContain('To Be Confirmed');

    const json = JSON.parse(formatBriefJson(brief));
    expect(BriefProjectSchema.safeParse(json).success).toBe(true);
  });

  it('rejects malformed saved briefs safely via schema validation', () => {
    expect(parseSavedBriefs([{ bad: 'data' }])).toEqual([]);
    expect(parseSavedBriefs('not-an-array')).toEqual([]);

    const { brief } = buildBriefFromRequest(PPT_EXAMPLE_REQUEST.text, 'Saved Check');
    expect(parseSavedBriefs([brief])).toHaveLength(1);

    // Backward compatibility: older saved briefs without replies/contradictions/extractionMode
    const legacyBrief = {
      id: brief.id,
      title: brief.title,
      rawRequest: brief.rawRequest,
      summary: brief.summary,
      requirements: brief.requirements,
      vagueFindings: brief.vagueFindings,
      questions: brief.questions,
      checklist: brief.checklist,
      humanReviewed: brief.humanReviewed,
      humanReviewedAt: brief.humanReviewedAt,
      createdAt: brief.createdAt,
      updatedAt: brief.updatedAt,
    };
    const migrated = parseSavedBriefs([legacyBrief]);
    expect(migrated).toHaveLength(1);
    expect(migrated[0].replies).toEqual([]);
    expect(migrated[0].contradictions).toEqual([]);
    expect(migrated[0].activityLog).toEqual([]);
    expect(migrated[0].extractionMode).toBe('rules');
  });
});
