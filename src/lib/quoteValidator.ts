import type { RequirementItem, SourceSpan } from '../types/brief.ts';

export interface QuoteVerificationResult {
  verified: boolean;
  span: SourceSpan | null;
  reason: string | null;
}

/**
 * Finds the exact verbatim occurrence of `quote` inside `sourceText`.
 * Never normalises case, punctuation, or whitespace — a quote must match exactly.
 */
export function findExactQuoteSpan(
  sourceText: string,
  quote: string,
  fromIndex = 0
): SourceSpan | null {
  if (!quote || quote.length === 0 || !sourceText) {
    return null;
  }

  const start = sourceText.indexOf(quote, Math.max(0, fromIndex));
  if (start === -1) {
    return null;
  }

  return {
    start,
    end: start + quote.length,
    quote: sourceText.slice(start, start + quote.length),
  };
}

/**
 * Verifies that a quote (and optional precomputed span) matches `sourceText` verbatim.
 */
export function verifyQuoteMatch(
  sourceText: string,
  quote: string | null | undefined,
  span?: SourceSpan | null
): QuoteVerificationResult {
  if (!quote || quote.trim().length === 0) {
    return {
      verified: false,
      span: null,
      reason: 'No source quote provided.',
    };
  }

  if (
    span &&
    Number.isInteger(span.start) &&
    Number.isInteger(span.end) &&
    span.start >= 0 &&
    span.end <= sourceText.length &&
    span.end > span.start &&
    sourceText.slice(span.start, span.end) === quote
  ) {
    return {
      verified: true,
      span: {
        start: span.start,
        end: span.end,
        quote: sourceText.slice(span.start, span.end),
      },
      reason: null,
    };
  }

  const located = findExactQuoteSpan(sourceText, quote);
  if (located) {
    return {
      verified: true,
      span: located,
      reason: null,
    };
  }

  return {
    verified: false,
    span: null,
    reason: 'Quote does not match the original request verbatim.',
  };
}

/**
 * Hard invariant from the BriefReady PPT: "No quote, no Confirmed".
 * Any item claiming CONFIRMED without a verified exact substring quote from
 * `sourceText` is automatically downgraded to UNCLEAR.
 */
export function enforceNoQuoteNoConfirmed(
  sourceText: string,
  requirements: RequirementItem[]
): { requirements: RequirementItem[]; downgradedCount: number } {
  let downgradedCount = 0;

  const validated = requirements.map((item) => {
    if (item.status === 'MISSING') {
      return {
        ...item,
        sourceQuote: null,
        quoteSpan: null,
        quoteVerified: false,
      };
    }

    const check = verifyQuoteMatch(sourceText, item.sourceQuote, item.quoteSpan);

    if (item.status === 'CONFIRMED' && !check.verified) {
      downgradedCount += 1;
      return {
        ...item,
        status: 'UNCLEAR' as const,
        originalStatus: item.originalStatus ?? 'CONFIRMED',
        quoteSpan: null,
        quoteVerified: false,
        validationNote: `Downgraded from CONFIRMED to UNCLEAR: ${check.reason ?? 'Quote could not be verified.'}`,
      };
    }

    return {
      ...item,
      quoteSpan: check.verified ? check.span : null,
      quoteVerified: check.verified,
      validationNote: check.verified
        ? item.validationNote
        : item.sourceQuote
          ? check.reason
          : item.validationNote,
    };
  });

  return { requirements: validated, downgradedCount };
}
