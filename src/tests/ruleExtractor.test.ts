import { describe, expect, it } from 'vitest';
import { PPT_EXAMPLE_REQUEST, TO_BE_CONFIRMED } from '../config/examples.ts';
import { detectVagueTerms, extractRequirementsFromRequest } from '../lib/ruleExtractor.ts';

describe('ruleExtractor', () => {
  it('flags PPT Slide 1 example accurately with zero invented facts', () => {
    const text = PPT_EXAMPLE_REQUEST.text;
    const result = extractRequirementsFromRequest(text);

    // Vague words "modern" and "quickly" must be detected with exact offsets
    const terms = result.vagueFindings.map((f) => f.quote);
    expect(terms).toContain('modern');
    expect(terms).toContain('quickly');
    result.vagueFindings.forEach((finding) => {
      expect(text.slice(finding.start, finding.end)).toBe(finding.quote);
    });

    const goal = result.requirements.find((r) => r.category === 'goal')!;
    expect(goal.status).toBe('UNCLEAR');
    expect(goal.sourceQuote).toBe('Build a modern website');
    expect(goal.quoteVerified).toBe(true);

    const timeline = result.requirements.find((r) => r.category === 'timeline')!;
    expect(timeline.status).toBe('UNCLEAR');
    expect(timeline.sourceQuote).toBe('quickly');
    expect(timeline.quoteVerified).toBe(true);

    const confirmed = result.requirements.filter((r) => r.status === 'CONFIRMED');
    expect(confirmed).toHaveLength(0);

    const missingCategories = ['pages', 'features', 'content', 'definition_of_done', 'budget', 'users', 'platform', 'constraints'];
    for (const cat of missingCategories) {
      const req = result.requirements.find((r) => r.category === cat)!;
      expect(req.status).toBe('MISSING');
      expect(req.statement).toBe(TO_BE_CONFIRMED);
      expect(req.sourceQuote).toBeNull();
    }
  });

  it('extracts concrete details as CONFIRMED with exact verbatim quotes', () => {
    const request =
      'Build a 5-page portfolio website with Home, About, Projects, Blog, and Contact pages, a contact form, mobile responsive layout, launched by 15 February 2027, budget $1,500. Client will supply all text and photos. Done when deployed on our domain and contact form sends emails.';

    const result = extractRequirementsFromRequest(request);
    const byCategory = (cat: string) => result.requirements.find((r) => r.category === cat)!;

    expect(byCategory('goal').status).toBe('CONFIRMED');
    expect(byCategory('pages').status).toBe('CONFIRMED');
    expect(byCategory('features').status).toBe('CONFIRMED');
    expect(byCategory('platform').status).toBe('CONFIRMED');
    expect(byCategory('timeline').status).toBe('CONFIRMED');
    expect(byCategory('budget').status).toBe('CONFIRMED');
    expect(byCategory('content').status).toBe('CONFIRMED');
    expect(byCategory('definition_of_done').status).toBe('CONFIRMED');

    // Hard guarantee: every CONFIRMED quote must be an exact substring
    for (const item of result.requirements) {
      if (item.status === 'CONFIRMED') {
        expect(item.quoteVerified).toBe(true);
        expect(item.sourceQuote).not.toBeNull();
        expect(request.includes(item.sourceQuote!)).toBe(true);
        expect(request.slice(item.quoteSpan!.start, item.quoteSpan!.end)).toBe(item.sourceQuote);
      }
    }
  });

  it('avoids false vague matches inside longer words', () => {
    const text = 'We serve breakfast orders and handle data cleanup.';
    const findings = detectVagueTerms(text);
    const terms = findings.map((f) => f.term);
    expect(terms).not.toContain('fast');
    expect(terms).not.toContain('clean');
  });

  it('handles overlapping vague phrases by preferring the longest match', () => {
    const text = 'Please deliver this as soon as possible.';
    const findings = detectVagueTerms(text);
    expect(findings).toHaveLength(1);
    expect(findings[0].quote).toBe('as soon as possible');
  });

  it('marks everything MISSING when input is empty or whitespace', () => {
    const result = extractRequirementsFromRequest('   ');
    expect(result.vagueFindings).toHaveLength(0);
    expect(result.requirements.every((r) => r.status === 'MISSING')).toBe(true);
    expect(result.requirements.every((r) => r.statement === TO_BE_CONFIRMED)).toBe(true);
  });

  it('recognises colon-separated deadline/budget and existing logo phrases', () => {
    const request =
      'Create an inventory tracking web app. Deadline: 2027-02-15. Budget: 5000. We already have a logo.';
    const result = extractRequirementsFromRequest(request);
    const byCategory = (cat: string) => result.requirements.find((r) => r.category === cat)!;

    expect(byCategory('timeline').status).toBe('CONFIRMED');
    expect(byCategory('budget').status).toBe('CONFIRMED');
    expect(byCategory('content').status).toBe('CONFIRMED');

    for (const item of result.requirements) {
      if (item.status === 'CONFIRMED') {
        expect(item.quoteVerified).toBe(true);
        expect(request.includes(item.sourceQuote!)).toBe(true);
      }
    }
  });

  it('never marks unsupported details CONFIRMED across vague multi-sentence requests', () => {
    const vagueRequests = [
      'Need a nice, simple, affordable site ASAP with standard features and a few pages.',
      'Please make something cool and professional like Airbnb, ready soon.',
      'Build a website that is clean, modern, scalable, secure, and user-friendly.',
    ];

    for (const text of vagueRequests) {
      const result = extractRequirementsFromRequest(text);
      for (const item of result.requirements) {
        if (item.status === 'CONFIRMED') {
          expect(item.quoteVerified).toBe(true);
          expect(item.sourceQuote).not.toBeNull();
          expect(text.slice(item.quoteSpan!.start, item.quoteSpan!.end)).toBe(item.sourceQuote);
        } else if (item.status === 'MISSING') {
          expect(item.statement).toBe(TO_BE_CONFIRMED);
          expect(item.sourceQuote).toBeNull();
        }
      }
      // Essential missing details like definition_of_done must never be fabricated
      expect(result.requirements.find((r) => r.category === 'definition_of_done')!.status).toBe(
        'MISSING'
      );
    }
  });
});
