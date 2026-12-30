import { ORIGINAL_SOURCE_LABEL } from '../config/examples.ts';
import type { ClientReply, ContradictionAlert } from '../types/brief.ts';

interface MessageSource {
  id: string;
  label: string;
  text: string;
}

interface ExtractedSignal {
  value: string;
  normalised: string;
  quote: string;
  sourceLabel: string;
}

const COMPLEX_FEATURE_PATTERN =
  /\b(?:payments?|stripe|razorpay|paypal|checkout|shopping cart|authentication|auth|login|sign[- ]?up|user accounts?|admin panel|dashboard|booking(?: system)?|live chat|api integration|role[- ]based access|inventory tracking|reporting|analytics|multilingual)\b/gi;

const TIGHT_TIMELINE_PATTERN =
  /\b(?:quickly|as soon as possible|asap|urgent(?:ly)?|immediately|right away|tomorrow|this week|in\s+[1-7]\s+days?|within\s+[1-7]\s+days?|in\s+1\s+week|within\s+1\s+week|1[- ]week\s+(?:timeline|deadline|sprint))\b/i;

const SIMPLICITY_PATTERN = /\b(?:simple|basic|minimal(?:ist)?|tiny|super simple|just a small)\b/i;

const LOW_BUDGET_PATTERN = /\b(?:cheap|low[- ]cost|tight budget|minimal budget|very low budget|as low as possible)\b/i;

const EXPLICIT_DATE_PATTERN =
  /\b(?:(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?)|(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}|in\s+\d+\s+(?:days?|weeks?|months?)|within\s+\d+\s+(?:days?|weeks?|months?))\b/gi;

const BUDGET_AMOUNT_PATTERN =
  /(?:[$₹€£]\s?\d[\d,]*(?:\.\d{1,2})?\s?[kKmM]?|\b(?:usd|inr|eur|gbp|rs\.?)\s?\d[\d,]*(?:\.\d{1,2})?\s?[kKmM]?|\bbudget(?:\s*[:=-]\s*|\s+(?:is|of|around|max|up to)\s+)\d[\d,]*(?:\.\d{1,2})?\s?[kKmM]?)/gi;

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
};

const PAGE_COUNT_PATTERN =
  /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)\s*[- ]?(?:pages?|screens?)\b/gi;

const CLIENT_PROVIDES_CONTENT_PATTERN =
  /\b(?:(?:client|we|i|team)\s+(?:will|can|already)\s+(?:provide|supply|share|send|have)\s+(?:all\s+|the\s+|a\s+|our\s+|my\s+)?(?:copy|text|content|images?|photos?|logos?|branding|brand assets?)|(?:copy|text|content|images?|photos?|logos?|branding)\s+(?:is|are|will be)\s+(?:ready|provided|supplied))\b/i;

const NEED_CREATE_CONTENT_PATTERN =
  /\b(?:need(?:s)?\s+(?:you to write|copywriting|content writing|stock photos?|logo design)|please\s+(?:write|create)\s+(?:all\s+|the\s+)?(?:copy|text|content|logo|images?)|no\s+(?:content|copy|text|images?|photos?|logo)\s+(?:yet|ready))\b/i;

function normaliseWhitespace(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

function normaliseMoney(raw: string): string {
  const numMatch = raw.match(/\d[\d,]*(?:\.\d{1,2})?/);
  if (!numMatch) return normaliseWhitespace(raw);
  let num = parseFloat(numMatch[0].replace(/,/g, ''));
  if (/k\b/i.test(raw)) num *= 1000;
  if (/m\b/i.test(raw)) num *= 1_000_000;
  return String(Math.round(num));
}

function parsePageCount(token: string): number | null {
  const lower = token.toLowerCase();
  if (/^\d+$/.test(lower)) return parseInt(lower, 10);
  return NUMBER_WORDS[lower] ?? null;
}

function uniqueComplexFeatures(text: string): string[] {
  const matches = text.match(COMPLEX_FEATURE_PATTERN) ?? [];
  const unique = new Set(matches.map((m) => m.toLowerCase().trim()));
  return [...unique];
}

function makeContradictionId(kind: string, quoteA: string, quoteB: string): string {
  const key = `${kind}|${normaliseWhitespace(quoteA)}|${normaliseWhitespace(quoteB)}`;
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return `contra-${kind}-${hash.toString(36)}`;
}

/**
 * Deterministic contradiction detector across the original client request and all
 * pasted client replies. Every alert cites exact verbatim quotes from the source messages.
 */
export function detectContradictions(
  rawRequest: string,
  replies: ClientReply[] = [],
  existingResolvedIds: Set<string> = new Set()
): ContradictionAlert[] {
  const sources: MessageSource[] = [
    { id: 'original', label: ORIGINAL_SOURCE_LABEL, text: rawRequest },
    ...replies.map((reply) => ({
      id: reply.id,
      label: reply.label,
      text: reply.text,
    })),
  ].filter((src) => src.text.trim().length > 0);

  const alerts: ContradictionAlert[] = [];
  const pushAlert = (alert: Omit<ContradictionAlert, 'id' | 'resolved'>) => {
    const id = makeContradictionId(alert.kind, alert.quoteA, alert.quoteB);
    if (alerts.some((a) => a.id === id)) return;
    alerts.push({
      ...alert,
      id,
      resolved: existingResolvedIds.has(id),
    });
  };

  // 1. Conflicting deadlines / dates
  const dateSignals: ExtractedSignal[] = [];
  for (const src of sources) {
    EXPLICIT_DATE_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = EXPLICIT_DATE_PATTERN.exec(src.text)) !== null) {
      const quote = src.text.slice(match.index, match.index + match[0].length);
      const norm = normaliseWhitespace(quote);
      if (!dateSignals.some((s) => s.normalised === norm)) {
        dateSignals.push({ value: quote, normalised: norm, quote, sourceLabel: src.label });
      }
    }
  }
  if (dateSignals.length >= 2) {
    const first = dateSignals[0];
    const last = dateSignals[dateSignals.length - 1];
    pushAlert({
      severity: 'HIGH',
      kind: 'deadline_conflict',
      title: 'Conflicting timelines or deadlines',
      explanation: `Two different dates/durations were mentioned (${first.sourceLabel} vs ${last.sourceLabel}). Confirm which deadline applies.`,
      quoteA: first.quote,
      sourceA: first.sourceLabel,
      quoteB: last.quote,
      sourceB: last.sourceLabel,
      suggestedQuestion: `You mentioned "${first.quote}" (${first.sourceLabel}) and "${last.quote}" (${last.sourceLabel}). Which target date should we treat as the final deadline?`,
    });
  }

  // 2. Conflicting budgets
  const budgetSignals: ExtractedSignal[] = [];
  for (const src of sources) {
    BUDGET_AMOUNT_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = BUDGET_AMOUNT_PATTERN.exec(src.text)) !== null) {
      const quote = src.text.slice(match.index, match.index + match[0].length);
      const norm = normaliseMoney(quote);
      if (!budgetSignals.some((s) => s.normalised === norm)) {
        budgetSignals.push({ value: quote, normalised: norm, quote, sourceLabel: src.label });
      }
    }
  }
  if (budgetSignals.length >= 2) {
    const first = budgetSignals[0];
    const last = budgetSignals[budgetSignals.length - 1];
    pushAlert({
      severity: 'HIGH',
      kind: 'budget_conflict',
      title: 'Conflicting budget figures',
      explanation: `Different budget amounts appear across the client messages (${first.sourceLabel} vs ${last.sourceLabel}).`,
      quoteA: first.quote,
      sourceA: first.sourceLabel,
      quoteB: last.quote,
      sourceB: last.sourceLabel,
      suggestedQuestion: `You mentioned both "${first.quote}" (${first.sourceLabel}) and "${last.quote}" (${last.sourceLabel}). Which budget figure is confirmed?`,
    });
  }

  // 3. Conflicting page / screen counts
  const pageSignals: { count: number; quote: string; sourceLabel: string }[] = [];
  for (const src of sources) {
    PAGE_COUNT_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = PAGE_COUNT_PATTERN.exec(src.text)) !== null) {
      const count = parsePageCount(match[1]);
      if (count === null) continue;
      const quote = src.text.slice(match.index, match.index + match[0].length);
      if (!pageSignals.some((s) => s.count === count)) {
        pageSignals.push({ count, quote, sourceLabel: src.label });
      }
    }
  }
  if (pageSignals.length >= 2) {
    const first = pageSignals[0];
    const last = pageSignals[pageSignals.length - 1];
    pushAlert({
      severity: 'HIGH',
      kind: 'page_count_conflict',
      title: 'Conflicting page or screen counts',
      explanation: `Different page/screen counts were stated (${first.count} vs ${last.count}).`,
      quoteA: first.quote,
      sourceA: first.sourceLabel,
      quoteB: last.quote,
      sourceB: last.sourceLabel,
      suggestedQuestion: `Earlier "${first.quote}" (${first.sourceLabel}) was mentioned, and later "${last.quote}" (${last.sourceLabel}). What is the exact page/screen count?`,
    });
  }

  // Combined signals across all messages
  const allFeatures: { label: string; quote: string; sourceLabel: string }[] = [];
  let tightTimelineHit: { quote: string; sourceLabel: string } | null = null;
  let simplicityHit: { quote: string; sourceLabel: string } | null = null;
  let lowBudgetHit: { quote: string; sourceLabel: string } | null = null;
  let clientProvidesHit: { quote: string; sourceLabel: string } | null = null;
  let needCreateHit: { quote: string; sourceLabel: string } | null = null;

  for (const src of sources) {
    const feats = uniqueComplexFeatures(src.text);
    for (const f of feats) {
      if (!allFeatures.some((existing) => existing.label === f)) {
        allFeatures.push({ label: f, quote: f, sourceLabel: src.label });
      }
    }
    if (!tightTimelineHit) {
      const m = src.text.match(TIGHT_TIMELINE_PATTERN);
      if (m) tightTimelineHit = { quote: m[0], sourceLabel: src.label };
    }
    if (!simplicityHit) {
      const m = src.text.match(SIMPLICITY_PATTERN);
      if (m) simplicityHit = { quote: m[0], sourceLabel: src.label };
    }
    if (!lowBudgetHit) {
      const m = src.text.match(LOW_BUDGET_PATTERN);
      if (m) lowBudgetHit = { quote: m[0], sourceLabel: src.label };
    }
    if (!clientProvidesHit) {
      const m = src.text.match(CLIENT_PROVIDES_CONTENT_PATTERN);
      if (m) clientProvidesHit = { quote: m[0], sourceLabel: src.label };
    }
    if (!needCreateHit) {
      const m = src.text.match(NEED_CREATE_CONTENT_PATTERN);
      if (m) needCreateHit = { quote: m[0], sourceLabel: src.label };
    }
  }

  const maxPages = pageSignals.reduce((max, s) => Math.max(max, s.count), 0);
  const heavyScope = allFeatures.length >= 3 || maxPages >= 8;
  const scopeQuoteObj =
    allFeatures.length >= 3
      ? {
          quote: allFeatures.slice(0, 3).map((f) => f.label).join(', '),
          sourceLabel: allFeatures[0].sourceLabel,
        }
      : maxPages >= 8
        ? pageSignals.find((p) => p.count === maxPages) ?? null
        : null;

  // 4. Scope vs tight timeline
  if (tightTimelineHit && heavyScope && scopeQuoteObj) {
    pushAlert({
      severity: 'HIGH',
      kind: 'scope_vs_timeline',
      title: 'Tight timeline vs. large feature scope',
      explanation: `Urgent wording ("${tightTimelineHit.quote}") conflicts with the requested scope size (${scopeQuoteObj.quote}). Clarify priority features or timeline flexibility.`,
      quoteA: tightTimelineHit.quote,
      sourceA: tightTimelineHit.sourceLabel,
      quoteB: scopeQuoteObj.quote,
      sourceB: scopeQuoteObj.sourceLabel,
      suggestedQuestion: `You asked for "${tightTimelineHit.quote}" along with ${scopeQuoteObj.quote}. Which features are required for launch day, and can the rest follow in a later phase?`,
    });
  }

  // 5. Simplicity claim vs complex feature scope
  if (simplicityHit && heavyScope && scopeQuoteObj) {
    pushAlert({
      severity: 'MEDIUM',
      kind: 'simplicity_vs_scope',
      title: '"Simple" request includes complex scope',
      explanation: `Describing the project as "${simplicityHit.quote}" may not match the complexity of ${scopeQuoteObj.quote}.`,
      quoteA: simplicityHit.quote,
      sourceA: simplicityHit.sourceLabel,
      quoteB: scopeQuoteObj.quote,
      sourceB: scopeQuoteObj.sourceLabel,
      suggestedQuestion: `You described this as "${simplicityHit.quote}", while also requesting ${scopeQuoteObj.quote}. Which parts are essential right now?`,
    });
  }

  // 6. Low budget vs complex scope
  if (lowBudgetHit && heavyScope && scopeQuoteObj) {
    pushAlert({
      severity: 'MEDIUM',
      kind: 'budget_vs_scope',
      title: 'Low-cost expectation vs. large scope',
      explanation: `Budget language ("${lowBudgetHit.quote}") may conflict with the requested scope (${scopeQuoteObj.quote}).`,
      quoteA: lowBudgetHit.quote,
      sourceA: lowBudgetHit.sourceLabel,
      quoteB: scopeQuoteObj.quote,
      sourceB: scopeQuoteObj.sourceLabel,
      suggestedQuestion: `With "${lowBudgetHit.quote}" in mind and features like ${scopeQuoteObj.quote}, what is your confirmed budget range and top priority feature?`,
    });
  }

  // 7. Content ownership conflict
  if (clientProvidesHit && needCreateHit) {
    pushAlert({
      severity: 'HIGH',
      kind: 'content_conflict',
      title: 'Conflicting content ownership',
      explanation: 'One statement says the client will supply content, while another says content still needs to be created or is not ready.',
      quoteA: clientProvidesHit.quote,
      sourceA: clientProvidesHit.sourceLabel,
      quoteB: needCreateHit.quote,
      sourceB: needCreateHit.sourceLabel,
      suggestedQuestion: `One message says "${clientProvidesHit.quote}" (${clientProvidesHit.sourceLabel}) and another says "${needCreateHit.quote}" (${needCreateHit.sourceLabel}). Which content items are ready vs. still needed?`,
    });
  }

  return alerts;
}
