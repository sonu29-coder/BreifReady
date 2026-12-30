import { VAGUE_TERM_RULES } from '../config/vagueTerms.ts';
import type { RequirementItem } from '../types/brief.ts';

const BARE_GENERIC_NOUN_PATTERN =
  /^(?:(?:a|an|the|my|our|your|new|this|that)\s+)*(?:web\s?site|site|web\s?app|web application|mobile app|app|application|platform|portal|project|page|pages|system|tool|thing|stuff|solution)[.!?,;:\s]*$/i;

const CONCRETE_TIMELINE_PATTERN =
  /\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}|q[1-4](?:\s+\d{4})?|\d+\s+(?:days?|weeks?|months?))\b/i;

const CONCRETE_BUDGET_PATTERN =
  /(?:[$₹€£]\s?\d|\b(?:usd|inr|eur|gbp|rs\.?)\s?\d|\b\d[\d,]*(?:\.\d{1,2})?\s?(?:usd|inr|eur|gbp|dollars?|rupees?|euros?|pounds?)\b)/i;

const ALWAYS_VAGUE_CATEGORIES = new Set([
  'goal',
  'features',
  'timeline',
  'budget',
  'pages',
  'users',
  'platform',
  'constraints',
  'general',
]);

/**
 * Returns a plain-English reason if a quote is too vague or generic to be
 * marked CONFIRMED, or null if the quote looks specific enough.
 */
export function findVagueConfirmedReason(
  category: RequirementItem['category'],
  quote: string | null | undefined
): string | null {
  if (!quote || quote.trim().length === 0) return null;
  const trimmed = quote.trim();

  if (BARE_GENERIC_NOUN_PATTERN.test(trimmed)) {
    return `Quote "${trimmed}" is too generic on its own to confirm specifics.`;
  }

  for (const rule of VAGUE_TERM_RULES) {
    // Only apply rules that fit this category or are cross-category subjective terms
    const relevant =
      rule.category === category ||
      rule.category === 'general' ||
      rule.category === 'goal' ||
      (category === 'definition_of_done' && ALWAYS_VAGUE_CATEGORIES.has(rule.category));

    if (!relevant) continue;

    // Reset stateful global regex before testing
    const matcher = new RegExp(rule.pattern.source, rule.pattern.flags.replace('g', ''));
    const match = trimmed.match(matcher);
    if (!match) continue;

    // Do not downgrade concrete dates/durations or explicit budgets
    if (category === 'timeline' && CONCRETE_TIMELINE_PATTERN.test(trimmed)) {
      continue;
    }
    if (category === 'budget' && CONCRETE_BUDGET_PATTERN.test(trimmed)) {
      continue;
    }

    const matchedWord = match[0].trim();
    return `Contains subjective/vague wording ("${matchedWord}") that needs clarification.`;
  }

  return null;
}

/**
 * Deterministic post-check applied to AI-extracted requirements so fuzzy or bare
 * generic quotes (like "modern", "quickly", or "website") can never inflate the
 * readiness score by being marked CONFIRMED.
 */
export function enforceNoVagueConfirmed(
  requirements: RequirementItem[]
): { requirements: RequirementItem[]; vagueDowngradedCount: number } {
  let vagueDowngradedCount = 0;

  const checked = requirements.map((item) => {
    if (item.status !== 'CONFIRMED') return item;

    const reason = findVagueConfirmedReason(item.category, item.sourceQuote);
    if (!reason) return item;

    vagueDowngradedCount += 1;
    return {
      ...item,
      status: 'UNCLEAR' as const,
      originalStatus: item.originalStatus ?? 'CONFIRMED',
      validationNote: `Downgraded from CONFIRMED to UNCLEAR: ${reason}`,
    };
  });

  return { requirements: checked, vagueDowngradedCount };
}
