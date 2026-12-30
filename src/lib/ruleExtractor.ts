import { TO_BE_CONFIRMED } from '../config/examples.ts';
import { REQUIREMENT_CATEGORIES } from '../config/requirementCategories.ts';
import { VAGUE_TERM_RULES } from '../config/vagueTerms.ts';
import type {
  RequirementCategoryId,
  RequirementItem,
  RequirementStatus,
  SourceSpan,
  VagueFinding,
} from '../types/brief.ts';
import { enforceNoQuoteNoConfirmed } from './quoteValidator.ts';

interface TextClause {
  start: number;
  end: number;
  text: string;
}

interface CategoryMatch {
  status: RequirementStatus;
  span: SourceSpan;
  statement: string;
  validationNote: string | null;
}

export interface RuleExtractionResult {
  requirements: RequirementItem[];
  vagueFindings: VagueFinding[];
  downgradedCount: number;
}

const GOAL_STRONG_PATTERN =
  /\b(?:build|create|develop|design|redesign|launch|make|need|want|looking for)\b[^.!?\n]{0,80}\b(?:website|web app|web application|mobile app|app|landing page|portfolio|online store|e-?commerce(?: site| store)?|dashboard|platform|portal|blog|system|tool|site|marketplace)\b/i;

const GOAL_FALLBACK_PATTERN =
  /\b(?:website|web app|web application|mobile app|landing page|portfolio|online store|e-?commerce(?: site| store)?|dashboard|platform|portal|blog|marketplace)\b/i;

const PAGES_EXPLICIT_PATTERN =
  /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?pages?\b|\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+screens?\b|\bpages?\s*(?::|include|including|are|like|-)\s*[^.!?\n]{2,120}|\b(?:home|about(?: us)?|contact(?: us)?|pricing|services|blog|faq|gallery|projects|portfolio|login|sign\s?up|checkout|product|cart|dashboard|privacy(?: policy)?|terms)\s*(?:,|\s+and\s+|\s*\/\s*|\s+pages?\b)/i;

const PAGES_VAGUE_PATTERN =
  /\b(?:a few|some|several|multiple|many|standard|basic)\s+(?:pages?|screens?)\b/i;

const FEATURES_EXPLICIT_PATTERN =
  /\b(?:contact form|lead form|sign[- ]?up|login|log in|authentication|auth|user accounts?|password reset|search(?: bar| filter)?|filter(?:s|ing)?|sorting|payments?|stripe|razorpay|paypal|checkout|shopping cart|cart|booking(?: system)?|appointments?|calendar|cms|blog management|admin panel|dashboard|analytics|notifications?|email alerts?|dark mode|live chat|chat|map(?: integration)?|google maps|newsletter|api integration|api|file upload|pdf export|export|reviews?|ratings?|wishlist|inventory tracking|reporting|reports?|role[- ]based access|multilingual)\b/i;

const FEATURES_VAGUE_PATTERN =
  /\b(?:standard|basic|usual|typical|all the|some|various|cool|nice)\s+features?\b|\bfeatures?\s+(?:etc|and more)\b/i;

const CONTENT_EXPLICIT_PATTERN =
  /\b(?:(?:client|we|i|team)\s+(?:will|can|already)\s+(?:provide|supply|share|send|have)\s+(?:all\s+|the\s+|a\s+|an\s+|our\s+|my\s+)?(?:copy|text|content|images?|photos?|logos?|branding|brand assets?|videos?|icons?)|(?:copy|text|content|images?|photos?|logos?|branding)\s+(?:is|are|will be)\s+(?:ready|provided|supplied|included)|need(?:s)?\s+(?:copywriting|content writing|stock photos?|logo design))\b/i;

const CONTENT_VAGUE_PATTERN =
  /\b(?:content|copy|text|images?|photos?|logo|branding)\s+(?:later|tbd|to be decided|maybe|soon|not ready|pending)\b|\bsome\s+(?:images?|photos?|content|text)\b/i;

const USERS_EXPLICIT_PATTERN =
  /\b(?:target (?:audience|users?)|built for|designed for|meant for|intended for|users? are|customers? are)\s+[^.,;!?\n]{3,80}|\bfor\s+(?:students?|teachers?|freelancers?|small business(?:es)?|agencies|clinics?|patients?|doctors?|shoppers?|buyers?|employees?|admins?|developers?|designers?|b2b|b2c|non[- ]?profits?|restaurants?|startups?)\b/i;

const USERS_VAGUE_PATTERN =
  /\b(?:for everyone|all users|general public|anyone|user[- ]friendly|easy to use|intuitive)\b/i;

const PLATFORM_EXPLICIT_PATTERN =
  /\b(?:mobile responsive|responsive(?: layout| design| web)?|desktop(?:\s+and\s+mobile)?|mobile web|web(?: app| application| platform|site)?\s+(?:and|&)\s+(?:ios|android|mobile)|ios(?:\s+and\s+android)?|android(?:\s+and\s+ios)?|react|next\.?js|wordpress|shopify|webflow|vue|angular|flutter|react native|chrome|safari|firefox|cross[- ]browser|tablet)\b/i;

const PLATFORM_VAGUE_PATTERN =
  /\b(?:mobile[- ]friendly|works everywhere|all devices|all browsers)\b/i;

const TIMELINE_EXPLICIT_PATTERN =
  /\b(?:by|before|on|until|deadline(?:\s+is|\s*[:=-])?|launch(?:ed|ing)?\s+(?:by|on|before)|due(?:\s+on|\s+by|\s*[:=-])?)\s+(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}|q[1-4](?:\s+\d{4})?|end of\s+(?:this\s+month|next\s+month|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?))|\b(?:in|within)\s+\d+\s+(?:days?|weeks?|months?)\b|\b\d+\s*[- ]?(?:day|week|month)\s+(?:timeline|deadline|sprint)\b/i;

const TIMELINE_VAGUE_PATTERN =
  /\b(?:quickly|as soon as possible|asap|urgent(?:ly)?|immediately|right away|soon|shortly|fast|this week|next week|flexible timeline|no rush)\b/i;

const BUDGET_EXPLICIT_PATTERN =
  /(?:[$₹€£]\s?\d[\d,]*(?:\.\d{1,2})?\s?[kKmM]?|\b(?:usd|inr|eur|gbp|rs\.?)\s?\d[\d,]*(?:\.\d{1,2})?\s?[kKmM]?|\b\d[\d,]*(?:\.\d{1,2})?\s?(?:usd|inr|eur|gbp|dollars?|rupees?|euros?|pounds?)\b|\bbudget(?:\s*[:=-]\s*|\s+(?:is|of|around|max|up to)\s+|\s+)[$₹€£]?\d[\d,]*(?:\.\d{1,2})?\s?[kKmM]?)/i;

const BUDGET_VAGUE_PATTERN =
  /\b(?:affordable|cheap|budget[- ]friendly|low[- ]cost|reasonable(?:\s+price|\s+budget)?|flexible budget|fair price|tight budget)\b/i;

const CONSTRAINTS_EXPLICIT_PATTERN =
  /\b(?:must\s+(?:use|follow|support|be|include|comply)|cannot|must not|should not|no\s+(?:third[- ]party|wordpress|cms|paid plugins?)|brand guidelines?|wcag(?:\s+\d\.\d)?|accessibility|gdpr|hipaa|pci|existing (?:domain|site|website|brand)|hosted on\s+[a-z0-9.-]+|hosting on\s+[a-z0-9.-]+|deploy(?:ed)? on\s+[a-z0-9.-]+|lighthouse\s+\d+)\b/i;

const CONSTRAINTS_VAGUE_PATTERN =
  /\b(?:seo[- ]friendly|scalable|secure|robust|high[- ]perform(?:ing|ance)|like\s+[A-Z][a-zA-Z0-9]+)\b/i;

const DOD_EXPLICIT_PATTERN =
  /\b(?:done when|definition of done|acceptance criteria|complete when|finished when|sign[- ]?off|client approval|final approval|live on\s+(?:our|the|my)\s+domain|deployed (?:on|to)\s+[^.,;!?\n]{2,40}|source code (?:delivered|handed over)|handover|passes? qa|tested and (?:verified|working|live)|sends? emails?|all forms? (?:work|tested))\b/i;

const DOD_VAGUE_PATTERN =
  /\b(?:ready to go|looks good|looks great|works well|fully finished)\b/i;

const GOAL_VAGUE_ADJECTIVE_PATTERN =
  /\b(?:modern|clean|sleek|minimal(?:ist)?|nice|cool|professional|attractive|stunning|fresh|engaging|simple|basic|standard|good[- ]looking)\b/i;

/**
 * Splits raw request text into sentence-level clauses while preserving exact
 * character offsets into `sourceText`.
 */
function splitIntoClauses(sourceText: string): TextClause[] {
  const clauses: TextClause[] = [];
  const regex = /[^.!?\n]+[.!?]?/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sourceText)) !== null) {
    const raw = match[0];
    const leadingWhitespace = raw.length - raw.trimStart().length;
    const trailingWhitespace = raw.length - raw.trimEnd().length;
    const start = match.index + leadingWhitespace;
    const end = match.index + raw.length - trailingWhitespace;

    if (end > start) {
      clauses.push({
        start,
        end,
        text: sourceText.slice(start, end),
      });
    }
  }

  return clauses;
}

function makeExactSpanFromRegexMatch(
  sourceText: string,
  clause: TextClause,
  match: RegExpMatchArray
): SourceSpan {
  const matchIndex = match.index ?? 0;
  const rawMatch = match[0];
  const leading = rawMatch.length - rawMatch.trimStart().length;
  const trailing = rawMatch.length - rawMatch.trimEnd().length;
  const start = clause.start + matchIndex + leading;
  const end = clause.start + matchIndex + rawMatch.length - trailing;

  return {
    start,
    end,
    quote: sourceText.slice(start, end),
  };
}

/**
 * Finds vague/ambiguous terms across `sourceText` with exact character offsets.
 * Prefers longer phrase matches when spans overlap.
 */
export function detectVagueTerms(sourceText: string): VagueFinding[] {
  const candidates: VagueFinding[] = [];

  for (const rule of VAGUE_TERM_RULES) {
    rule.pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.pattern.exec(sourceText)) !== null) {
      const rawQuote = match[0];
      const trimmedEnd = rawQuote.trimEnd();
      const start = match.index;
      const end = start + trimmedEnd.length;

      if (end <= start) continue;

      candidates.push({
        id: `vague-${start}-${end}`,
        term: rule.term.trim(),
        quote: sourceText.slice(start, end),
        start,
        end,
        category: rule.category,
        reason: rule.reason,
        suggestion: rule.suggestion,
      });

      if (match[0].length === 0) {
        rule.pattern.lastIndex += 1;
      }
    }
  }

  // Sort by longest span first so phrases like "as soon as possible" beat "soon".
  candidates.sort((a, b) => {
    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return a.start - b.start;
  });

  const accepted: VagueFinding[] = [];
  for (const candidate of candidates) {
    const overlaps = accepted.some(
      (existing) => candidate.start < existing.end && candidate.end > existing.start
    );
    if (!overlaps) {
      accepted.push(candidate);
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

function findFirstMatchInClauses(
  sourceText: string,
  clauses: TextClause[],
  pattern: RegExp
): { clause: TextClause; span: SourceSpan } | null {
  for (const clause of clauses) {
    const match = clause.text.match(pattern);
    if (match) {
      return {
        clause,
        span: makeExactSpanFromRegexMatch(sourceText, clause, match),
      };
    }
  }
  return null;
}

function matchCategory(
  categoryId: RequirementCategoryId,
  sourceText: string,
  clauses: TextClause[],
  vagueFindings: VagueFinding[]
): CategoryMatch | null {
  if (categoryId === 'goal') {
    const hit =
      findFirstMatchInClauses(sourceText, clauses, GOAL_STRONG_PATTERN) ??
      findFirstMatchInClauses(sourceText, clauses, GOAL_FALLBACK_PATTERN);
    if (!hit) return null;

    const hasVagueGoalWord = GOAL_VAGUE_ADJECTIVE_PATTERN.test(hit.span.quote);
    const hasOnlyFallbackNoun =
      !GOAL_STRONG_PATTERN.test(hit.span.quote) && GOAL_FALLBACK_PATTERN.test(hit.span.quote);

    if (hasVagueGoalWord || hasOnlyFallbackNoun) {
      const vagueTerms = vagueFindings
        .filter((f) => f.start >= hit.span.start && f.end <= hit.span.end)
        .map((f) => `"${f.quote}"`);
      const detail =
        vagueTerms.length > 0
          ? `unclear phrasing (${vagueTerms.join(', ')})`
          : 'purpose and scope are not yet specified';
      return {
        status: 'UNCLEAR',
        span: hit.span,
        statement: `${TO_BE_CONFIRMED} — ${detail} in "${hit.span.quote}".`,
        validationNote: 'Goal mentions a vague term or lacks concrete scope details.',
      };
    }

    return {
      status: 'CONFIRMED',
      span: hit.span,
      statement: hit.span.quote,
      validationNote: null,
    };
  }

  if (categoryId === 'pages') {
    const explicitHit = findFirstMatchInClauses(sourceText, clauses, PAGES_EXPLICIT_PATTERN);
    if (explicitHit) {
      // Check whether the clause contains a vague count directly before page/screen
      if (PAGES_VAGUE_PATTERN.test(explicitHit.span.quote)) {
        return {
          status: 'UNCLEAR',
          span: explicitHit.span,
          statement: `${TO_BE_CONFIRMED} — exact page list/count unclear in "${explicitHit.span.quote}".`,
          validationNote: 'Page count is phrased vaguely.',
        };
      }

      // Capture the concise relevant substring of the clause for multi-page lists
      const span = explicitHit.span.quote.includes(',') || /include|are|:/i.test(explicitHit.span.quote)
        ? explicitHit.span
        : {
            start: explicitHit.clause.start,
            end: explicitHit.clause.end,
            quote: sourceText.slice(explicitHit.clause.start, explicitHit.clause.end),
          };
      // If using whole clause, avoid duplicating unrelated massive sentences
      const chosenSpan = span.quote.length <= 160 ? span : explicitHit.span;
      return {
        status: 'CONFIRMED',
        span: chosenSpan,
        statement: chosenSpan.quote,
        validationNote: null,
      };
    }

    const vagueHit = findFirstMatchInClauses(sourceText, clauses, PAGES_VAGUE_PATTERN);
    if (vagueHit) {
      return {
        status: 'UNCLEAR',
        span: vagueHit.span,
        statement: `${TO_BE_CONFIRMED} — unclear page count "${vagueHit.span.quote}".`,
        validationNote: 'No exact page names or count provided.',
      };
    }
    return null;
  }

  if (categoryId === 'features') {
    const explicitHit = findFirstMatchInClauses(sourceText, clauses, FEATURES_EXPLICIT_PATTERN);
    if (explicitHit) {
      // Find all explicit feature matches inside the same clause to return exact span covering them
      const globalPattern = new RegExp(FEATURES_EXPLICIT_PATTERN.source, 'gi');
      const matches = [...explicitHit.clause.text.matchAll(globalPattern)];
      const firstMatch = matches[0];
      const lastMatch = matches[matches.length - 1];
      const start = explicitHit.clause.start + (firstMatch.index ?? 0);
      const end = explicitHit.clause.start + (lastMatch.index ?? 0) + lastMatch[0].length;
      const span: SourceSpan = { start, end, quote: sourceText.slice(start, end) };

      return {
        status: 'CONFIRMED',
        span,
        statement: span.quote,
        validationNote: null,
      };
    }

    const vagueHit = findFirstMatchInClauses(sourceText, clauses, FEATURES_VAGUE_PATTERN);
    if (vagueHit) {
      return {
        status: 'UNCLEAR',
        span: vagueHit.span,
        statement: `${TO_BE_CONFIRMED} — unclear feature phrase "${vagueHit.span.quote}".`,
        validationNote: 'Features are described vaguely without listing specific actions.',
      };
    }
    return null;
  }

  if (categoryId === 'content') {
    const explicitHit = findFirstMatchInClauses(sourceText, clauses, CONTENT_EXPLICIT_PATTERN);
    if (explicitHit) {
      return {
        status: 'CONFIRMED',
        span: explicitHit.span,
        statement: explicitHit.span.quote,
        validationNote: null,
      };
    }

    const vagueHit = findFirstMatchInClauses(sourceText, clauses, CONTENT_VAGUE_PATTERN);
    if (vagueHit) {
      return {
        status: 'UNCLEAR',
        span: vagueHit.span,
        statement: `${TO_BE_CONFIRMED} — content readiness unclear in "${vagueHit.span.quote}".`,
        validationNote: 'Content availability or ownership is not firmly confirmed.',
      };
    }
    return null;
  }

  if (categoryId === 'users') {
    const explicitHit = findFirstMatchInClauses(sourceText, clauses, USERS_EXPLICIT_PATTERN);
    if (explicitHit) {
      if (USERS_VAGUE_PATTERN.test(explicitHit.span.quote)) {
        return {
          status: 'UNCLEAR',
          span: explicitHit.span,
          statement: `${TO_BE_CONFIRMED} — target audience is too broad in "${explicitHit.span.quote}".`,
          validationNote: 'Target users are described too broadly.',
        };
      }
      return {
        status: 'CONFIRMED',
        span: explicitHit.span,
        statement: explicitHit.span.quote,
        validationNote: null,
      };
    }

    const vagueHit = findFirstMatchInClauses(sourceText, clauses, USERS_VAGUE_PATTERN);
    if (vagueHit) {
      return {
        status: 'UNCLEAR',
        span: vagueHit.span,
        statement: `${TO_BE_CONFIRMED} — unclear user requirement "${vagueHit.span.quote}".`,
        validationNote: 'Usability phrase detected without naming the specific audience.',
      };
    }
    return null;
  }

  if (categoryId === 'platform') {
    const explicitHit = findFirstMatchInClauses(sourceText, clauses, PLATFORM_EXPLICIT_PATTERN);
    if (explicitHit) {
      const globalPattern = new RegExp(PLATFORM_EXPLICIT_PATTERN.source, 'gi');
      const matches = [...explicitHit.clause.text.matchAll(globalPattern)];
      const firstMatch = matches[0];
      const lastMatch = matches[matches.length - 1];
      const start = explicitHit.clause.start + (firstMatch.index ?? 0);
      const end = explicitHit.clause.start + (lastMatch.index ?? 0) + lastMatch[0].length;
      const span: SourceSpan = { start, end, quote: sourceText.slice(start, end) };
      return {
        status: 'CONFIRMED',
        span,
        statement: span.quote,
        validationNote: null,
      };
    }

    const vagueHit = findFirstMatchInClauses(sourceText, clauses, PLATFORM_VAGUE_PATTERN);
    if (vagueHit) {
      return {
        status: 'UNCLEAR',
        span: vagueHit.span,
        statement: `${TO_BE_CONFIRMED} — unclear platform requirement "${vagueHit.span.quote}".`,
        validationNote: 'Device/platform expectations are not specifically defined.',
      };
    }
    return null;
  }

  if (categoryId === 'timeline') {
    const explicitHit = findFirstMatchInClauses(sourceText, clauses, TIMELINE_EXPLICIT_PATTERN);
    if (explicitHit) {
      return {
        status: 'CONFIRMED',
        span: explicitHit.span,
        statement: explicitHit.span.quote,
        validationNote: null,
      };
    }

    const vagueHit = findFirstMatchInClauses(sourceText, clauses, TIMELINE_VAGUE_PATTERN);
    if (vagueHit) {
      return {
        status: 'UNCLEAR',
        span: vagueHit.span,
        statement: `${TO_BE_CONFIRMED} — vague timeline term "${vagueHit.span.quote}".`,
        validationNote: 'No concrete date or duration was provided.',
      };
    }
    return null;
  }

  if (categoryId === 'budget') {
    const explicitHit = findFirstMatchInClauses(sourceText, clauses, BUDGET_EXPLICIT_PATTERN);
    if (explicitHit) {
      return {
        status: 'CONFIRMED',
        span: explicitHit.span,
        statement: explicitHit.span.quote,
        validationNote: null,
      };
    }

    const vagueHit = findFirstMatchInClauses(sourceText, clauses, BUDGET_VAGUE_PATTERN);
    if (vagueHit) {
      return {
        status: 'UNCLEAR',
        span: vagueHit.span,
        statement: `${TO_BE_CONFIRMED} — vague budget term "${vagueHit.span.quote}".`,
        validationNote: 'No numeric budget figure or range was provided.',
      };
    }
    return null;
  }

  if (categoryId === 'constraints') {
    const explicitHit = findFirstMatchInClauses(sourceText, clauses, CONSTRAINTS_EXPLICIT_PATTERN);
    if (explicitHit) {
      return {
        status: 'CONFIRMED',
        span: explicitHit.span,
        statement: explicitHit.span.quote,
        validationNote: null,
      };
    }

    const vagueHit = findFirstMatchInClauses(sourceText, clauses, CONSTRAINTS_VAGUE_PATTERN);
    if (vagueHit) {
      return {
        status: 'UNCLEAR',
        span: vagueHit.span,
        statement: `${TO_BE_CONFIRMED} — unclear constraint "${vagueHit.span.quote}".`,
        validationNote: 'Quality or reference constraint lacks measurable criteria.',
      };
    }
    return null;
  }

  if (categoryId === 'definition_of_done') {
    const explicitHit = findFirstMatchInClauses(sourceText, clauses, DOD_EXPLICIT_PATTERN);
    if (explicitHit) {
      const span =
        explicitHit.clause.text.length <= 160
          ? {
              start: explicitHit.clause.start,
              end: explicitHit.clause.end,
              quote: sourceText.slice(explicitHit.clause.start, explicitHit.clause.end),
            }
          : explicitHit.span;
      return {
        status: 'CONFIRMED',
        span,
        statement: span.quote,
        validationNote: null,
      };
    }

    const vagueHit = findFirstMatchInClauses(sourceText, clauses, DOD_VAGUE_PATTERN);
    if (vagueHit) {
      return {
        status: 'UNCLEAR',
        span: vagueHit.span,
        statement: `${TO_BE_CONFIRMED} — vague completion wording "${vagueHit.span.quote}".`,
        validationNote: 'No measurable acceptance criteria were provided.',
      };
    }
    return null;
  }

  return null;
}

/**
 * Rule-based English extraction engine.
 * - Never invents requirements or facts.
 * - Every CONFIRMED item must carry an exact verified substring quote.
 * - Unmentioned categories remain visible as MISSING ("To Be Confirmed").
 * - Runs offline with zero API keys.
 */
export function extractRequirementsFromRequest(rawRequest: string): RuleExtractionResult {
  const clauses = splitIntoClauses(rawRequest);
  const vagueFindings = detectVagueTerms(rawRequest);

  const rawRequirements: RequirementItem[] = REQUIREMENT_CATEGORIES.map((category) => {
    const match = matchCategory(category.id, rawRequest, clauses, vagueFindings);

    if (!match) {
      return {
        id: `req-${category.id}`,
        category: category.id,
        label: category.label,
        statement: TO_BE_CONFIRMED,
        status: 'MISSING',
        sourceQuote: null,
        quoteSpan: null,
        quoteVerified: false,
        validationNote: 'Not stated in the original client request.',
        isManuallyEdited: false,
      };
    }

    return {
      id: `req-${category.id}`,
      category: category.id,
      label: category.label,
      statement: match.statement,
      status: match.status,
      sourceQuote: match.span.quote,
      quoteSpan: match.span,
      quoteVerified: true,
      validationNote: match.validationNote,
      isManuallyEdited: false,
    };
  });

  const { requirements, downgradedCount } = enforceNoQuoteNoConfirmed(
    rawRequest,
    rawRequirements
  );

  return {
    requirements,
    vagueFindings,
    downgradedCount,
  };
}
