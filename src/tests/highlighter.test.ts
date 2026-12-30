import { describe, expect, it } from 'vitest';
import { PPT_EXAMPLE_REQUEST } from '../config/examples.ts';
import { buildSourceSegments } from '../lib/highlighter.ts';
import { extractRequirementsFromRequest } from '../lib/ruleExtractor.ts';

describe('highlighter', () => {
  it('reconstructs the exact original text with zero dropped or duplicated characters', () => {
    const samples = [
      PPT_EXAMPLE_REQUEST.text,
      'Build a 5-page portfolio website with Home, About, Projects, Blog, and Contact pages, a contact form, mobile responsive layout, launched by 15 February 2027, budget $1,500. Client will supply all text and photos. Done when deployed on our domain and contact form sends emails.',
      'We need a clean, simple, fast website ASAP with standard features and affordable pricing.',
    ];

    for (const raw of samples) {
      const { requirements, vagueFindings } = extractRequirementsFromRequest(raw);
      const segments = buildSourceSegments(raw, requirements, vagueFindings);
      const rebuilt = segments.map((s) => s.text).join('');
      expect(rebuilt).toBe(raw);
    }
  });

  it('highlights both vague words inside the PPT Slide 1 example', () => {
    const raw = PPT_EXAMPLE_REQUEST.text;
    const { requirements, vagueFindings } = extractRequirementsFromRequest(raw);
    const segments = buildSourceSegments(raw, requirements, vagueFindings);

    const vagueSegments = segments.filter((s) => s.kind === 'vague');
    expect(vagueSegments.map((s) => s.text)).toEqual(['modern', 'quickly']);
  });
});
