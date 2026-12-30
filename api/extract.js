import { z } from 'zod';

/**
 * Self-contained Vercel Serverless Function: POST /api/extract
 * Zero relative .ts imports so Vercel's Node.js ESM runtime executes reliably.
 * Reads process.env.GEMINI_API_KEY strictly on the server.
 */

const TO_BE_CONFIRMED = 'To Be Confirmed';
const ORIGINAL_SOURCE_ID = 'original';
const ORIGINAL_SOURCE_LABEL = 'Original Request';
const MAX_REQUEST_LENGTH = 20000;
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
];
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiWithRetry(apiKey, preferredModel, candidate) {
  const models = [preferredModel, ...FALLBACK_MODELS.filter((m) => m !== preferredModel)];
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
    contents: [{ role: 'user', parts: [{ text: candidate }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
    },
  });

  let lastResponse = null;
  let lastModel = preferredModel;

  for (const model of models) {
    lastModel = model;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      let res;
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body,
        });
      } catch {
        res = null;
      }

      if (res && res.ok) {
        return { ok: true, response: res, model };
      }

      lastResponse = res;
      const status = res ? res.status : 0;

      // Retry once briefly on temporary high-demand/rate-limit spikes
      if (attempt === 0 && (status === 429 || status === 503)) {
        await sleep(600);
        continue;
      }

      // On model unavailable / high demand, move to next fallback model
      if (status === 404 || RETRYABLE_STATUSES.has(status) || status === 0) {
        break;
      }

      // Non-retryable client/auth error (e.g., 401/403)
      return { ok: false, response: res, model };
    }
  }

  return { ok: false, response: lastResponse, model: lastModel };
}

const CATEGORIES = [
  { id: 'goal', label: 'Project Goal & Scope' },
  { id: 'pages', label: 'Pages / Screens' },
  { id: 'features', label: 'Features & Functionality' },
  { id: 'timeline', label: 'Deadline & Timeline' },
  { id: 'definition_of_done', label: 'Definition of Done' },
  { id: 'content', label: 'Content & Assets' },
  { id: 'platform', label: 'Platform & Devices' },
  { id: 'budget', label: 'Budget' },
  { id: 'users', label: 'Target Users' },
  { id: 'constraints', label: 'Constraints & References' },
];

const RequirementStatusSchema = z.enum(['CONFIRMED', 'UNCLEAR', 'MISSING']);
const RequirementCategoryIdSchema = z.enum([
  'goal',
  'pages',
  'features',
  'content',
  'users',
  'platform',
  'timeline',
  'budget',
  'constraints',
  'definition_of_done',
]);

const ExtractionOutputContractSchema = z
  .object({
    requirements: z.array(
      z
        .object({
          category: RequirementCategoryIdSchema,
          statement: z.string().min(1),
          status: RequirementStatusSchema,
          sourceQuote: z.string().nullable(),
        })
        .strict()
    ),
  })
  .strict();

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function buildSystemPrompt() {
  const categoryList = CATEGORIES.map((c) => `${c.id} (${c.label})`).join(', ');
  return [
    'You are the strict requirement extractor for BriefReady.',
    'Extract project requirements ONLY from the exact English client request provided.',
    'NEVER invent facts, requirements, names, budgets, deadlines, or assumptions.',
    `Return JSON matching EXACTLY: { "requirements": [{ "category": one of [${categoryList}], "statement": string, "status": "CONFIRMED" | "UNCLEAR" | "MISSING", "sourceQuote": string | null }] }`,
    'Rules:',
    '1. Every item marked CONFIRMED MUST include an exact verbatim substring copied character-for-character from the client request in sourceQuote.',
    '2. If a category uses subjective or vague words (like "modern", "quickly", "fast", "soon", "ASAP", "simple", "basic", "clean", "nice", "affordable", "a few", "standard"), mark it UNCLEAR (NEVER CONFIRMED) and quote the exact vague phrase.',
    '3. If a category is not stated in the request, mark it MISSING, set statement to "To Be Confirmed", and set sourceQuote to null.',
    '4. Do not add extra keys or markdown fences. Return strict JSON only.',
  ].join('\n');
}

function findExactQuoteSpan(sourceText, quote) {
  if (!quote || typeof quote !== 'string' || !sourceText) return null;
  const start = sourceText.indexOf(quote);
  if (start === -1) return null;
  return {
    start,
    end: start + quote.length,
    quote: sourceText.slice(start, start + quote.length),
  };
}

const BARE_GENERIC_NOUN_PATTERN =
  /^(?:(?:a|an|the|my|our|your|new|this|that)\s+)*(?:web\s?site|site|web\s?app|web application|mobile app|app|application|platform|portal|project|page|pages|system|tool|thing|stuff|solution)[.!?,;:\s]*$/i;

const CONCRETE_TIMELINE_PATTERN =
  /\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}|q[1-4](?:\s+\d{4})?|\d+\s+(?:days?|weeks?|months?))\b/i;

const CONCRETE_BUDGET_PATTERN =
  /(?:[$₹€£]\s?\d|\b(?:usd|inr|eur|gbp|rs\.?)\s?\d|\b\d[\d,]*(?:\.\d{1,2})?\s?(?:usd|inr|eur|gbp|dollars?|rupees?|euros?|pounds?)\b)/i;

const VAGUE_GUARD_RULES = [
  { pattern: /\bas soon as possible\b/i, category: 'timeline' },
  { pattern: /\bright away\b/i, category: 'timeline' },
  { pattern: /\bquickly\b/i, category: 'timeline' },
  { pattern: /\basap\b/i, category: 'timeline' },
  { pattern: /\burgent(?:ly)?\b/i, category: 'timeline' },
  { pattern: /\bimmediately\b/i, category: 'timeline' },
  { pattern: /\bsoon\b/i, category: 'timeline' },
  { pattern: /\bshortly\b/i, category: 'timeline' },
  { pattern: /\bfast\b/i, category: 'timeline' },
  { pattern: /\bmodern\b/i, category: 'goal' },
  { pattern: /\bclean\b/i, category: 'goal' },
  { pattern: /\bsleek\b/i, category: 'goal' },
  { pattern: /\bminimal(?:ist)?\b/i, category: 'goal' },
  { pattern: /\bprofessional\b/i, category: 'goal' },
  { pattern: /\battractive\b/i, category: 'goal' },
  { pattern: /\bnice\b/i, category: 'goal' },
  { pattern: /\bcool\b/i, category: 'goal' },
  { pattern: /\bstunning\b/i, category: 'goal' },
  { pattern: /\bfresh\b/i, category: 'goal' },
  { pattern: /\bengaging\b/i, category: 'goal' },
  { pattern: /\bsimple\b/i, category: 'features' },
  { pattern: /\bbasic\b/i, category: 'features' },
  { pattern: /\bstandard\b/i, category: 'features' },
  { pattern: /\btypical\b/i, category: 'features' },
  { pattern: /\busual\b/i, category: 'features' },
  { pattern: /\buser[- ]friendly\b/i, category: 'users' },
  { pattern: /\bintuitive\b/i, category: 'users' },
  { pattern: /\beasy to use\b/i, category: 'users' },
  { pattern: /\ba few\b/i, category: 'pages' },
  { pattern: /\bsome\b/i, category: 'general' },
  { pattern: /\bseveral\b/i, category: 'general' },
  { pattern: /\bvarious\b/i, category: 'general' },
  { pattern: /\band more\b/i, category: 'features' },
  { pattern: /\betc\.?\b/i, category: 'general' },
  { pattern: /\beverything\b/i, category: 'features' },
  { pattern: /\bthings\b/i, category: 'general' },
  { pattern: /\bstuff\b/i, category: 'general' },
  { pattern: /\bbudget[- ]friendly\b/i, category: 'budget' },
  { pattern: /\baffordable\b/i, category: 'budget' },
  { pattern: /\bcheap\b/i, category: 'budget' },
  { pattern: /\breasonable\b/i, category: 'budget' },
  { pattern: /\blow[- ]cost\b/i, category: 'budget' },
  { pattern: /\bmobile[- ]friendly\b/i, category: 'platform' },
  { pattern: /\bseo[- ]friendly\b/i, category: 'constraints' },
  { pattern: /\bscalable\b/i, category: 'constraints' },
  { pattern: /\bsecure\b/i, category: 'constraints' },
  { pattern: /\brobust\b/i, category: 'constraints' },
  { pattern: /\bflexible\b/i, category: 'general' },
  { pattern: /\blike\s+(?:[A-Z][a-zA-Z0-9]+|that|this)\b/, category: 'constraints' },
];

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

function enforceNoVagueConfirmed(requirements) {
  let vagueDowngradedCount = 0;
  const checked = requirements.map((item) => {
    if (item.status !== 'CONFIRMED') return item;
    const trimmed = typeof item.sourceQuote === 'string' ? item.sourceQuote.trim() : '';
    if (!trimmed) return item;

    let reason = null;
    if (BARE_GENERIC_NOUN_PATTERN.test(trimmed)) {
      reason = `Quote "${trimmed}" is too generic on its own to confirm specifics.`;
    } else {
      for (const rule of VAGUE_GUARD_RULES) {
        const relevant =
          rule.category === item.category ||
          rule.category === 'general' ||
          rule.category === 'goal' ||
          (item.category === 'definition_of_done' && ALWAYS_VAGUE_CATEGORIES.has(rule.category));
        if (!relevant) continue;

        const match = trimmed.match(rule.pattern);
        if (!match) continue;
        if (item.category === 'timeline' && CONCRETE_TIMELINE_PATTERN.test(trimmed)) continue;
        if (item.category === 'budget' && CONCRETE_BUDGET_PATTERN.test(trimmed)) continue;

        reason = `Contains subjective/vague wording ("${match[0].trim()}") that needs clarification.`;
        break;
      }
    }

    if (!reason) return item;
    vagueDowngradedCount += 1;
    return {
      ...item,
      status: 'UNCLEAR',
      originalStatus: item.originalStatus ?? 'CONFIRMED',
      validationNote: `Downgraded from CONFIRMED to UNCLEAR: ${reason}`,
    };
  });
  return { requirements: checked, vagueDowngradedCount };
}

function enforceNoQuoteNoConfirmed(sourceText, requirements) {
  let downgradedCount = 0;
  const validated = requirements.map((item) => {
    if (item.status === 'MISSING') {
      return { ...item, sourceQuote: null, quoteSpan: null, quoteVerified: false };
    }
    const span =
      item.sourceQuote && item.sourceQuote.trim().length > 0
        ? findExactQuoteSpan(sourceText, item.sourceQuote)
        : null;
    if (item.status === 'CONFIRMED' && !span) {
      downgradedCount += 1;
      return {
        ...item,
        status: 'UNCLEAR',
        originalStatus: 'CONFIRMED',
        quoteSpan: null,
        quoteVerified: false,
        validationNote: 'Downgraded from CONFIRMED to UNCLEAR: Quote does not match the original request verbatim.',
      };
    }
    return {
      ...item,
      quoteSpan: span,
      quoteVerified: Boolean(span),
      validationNote: span
        ? item.validationNote
        : item.sourceQuote
          ? 'Quote does not match the original request verbatim.'
          : item.validationNote,
    };
  });
  return { requirements: validated, downgradedCount };
}

async function readRequestBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body);
    }
    return req.body;
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (chunks.length === 0) return null;
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      sendJson(res, 503, {
        error:
          'Server Gemini API key is not configured. Set GEMINI_API_KEY in environment variables.',
        code: 'GEMINI_NOT_CONFIGURED',
      });
      return;
    }

    let parsedBody;
    try {
      parsedBody = await readRequestBody(req);
    } catch {
      sendJson(res, 400, { error: 'Invalid JSON request body.', code: 'INVALID_JSON_BODY' });
      return;
    }

    const candidate =
      parsedBody && typeof parsedBody === 'object' ? parsedBody.rawRequest : undefined;

    if (typeof candidate !== 'string' || candidate.trim().length === 0) {
      sendJson(res, 400, {
        error: 'rawRequest must be a non-empty string.',
        code: 'INVALID_REQUEST',
      });
      return;
    }

    if (candidate.length > MAX_REQUEST_LENGTH) {
      sendJson(res, 400, {
        error: `rawRequest exceeds the ${MAX_REQUEST_LENGTH}-character limit.`,
        code: 'REQUEST_TOO_LARGE',
      });
      return;
    }

    const preferredModel = (process.env.GEMINI_MODEL || '').trim() || DEFAULT_GEMINI_MODEL;
    const call = await callGeminiWithRetry(apiKey, preferredModel, candidate);
    const model = call.model;

    if (!call.ok) {
      if (!call.response) {
        sendJson(res, 502, {
          error: 'AI Helper is temporarily unreachable.',
          code: 'UPSTREAM_NETWORK_ERROR',
        });
        return;
      }
      const upstream = call.response;
      let upstreamMessage = '';
      try {
        const errJson = await upstream.json();
        if (typeof errJson?.error?.message === 'string') {
          upstreamMessage = errJson.error.message.trim().slice(0, 220);
        }
      } catch {
        upstreamMessage = '';
      }
      const code =
        upstream.status === 503 || upstream.status === 429
          ? 'UPSTREAM_BUSY'
          : 'UPSTREAM_ERROR';
      const detail = upstreamMessage ? ` (${upstreamMessage})` : '';
      sendJson(res, 502, {
        error:
          code === 'UPSTREAM_BUSY'
            ? 'AI Helper is busy right now.'
            : `Gemini API returned HTTP ${upstream.status}${detail}.`,
        code,
      });
      return;
    }

    const upstream = call.response;

    let textOutput;
    try {
      const json = await upstream.json();
      textOutput = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    } catch {
      sendJson(res, 502, {
        error: 'Gemini returned an unreadable response payload.',
        code: 'INVALID_UPSTREAM_PAYLOAD',
      });
      return;
    }

    if (!textOutput) {
      sendJson(res, 502, {
        error: 'Gemini returned an empty extraction result.',
        code: 'EMPTY_UPSTREAM_PAYLOAD',
      });
      return;
    }

    let parsedJson;
    try {
      parsedJson = JSON.parse(textOutput);
    } catch {
      sendJson(res, 422, {
        error: 'Gemini output was not valid JSON. Strict validation rejected it.',
        code: 'INVALID_JSON',
      });
      return;
    }

    const validated = ExtractionOutputContractSchema.safeParse(parsedJson);
    if (!validated.success) {
      sendJson(res, 422, {
        error: 'Gemini JSON output did not match the strict BriefReady schema.',
        code: 'SCHEMA_VALIDATION_FAILED',
      });
      return;
    }

    const byCategory = new Map(validated.data.requirements.map((item) => [item.category, item]));
    const assembled = CATEGORIES.map((category) => {
      const found = byCategory.get(category.id);
      if (!found || found.status === 'MISSING') {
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
        statement: found.statement.trim() || TO_BE_CONFIRMED,
        status: found.status,
        sourceQuote: found.sourceQuote,
        sourceId: found.sourceQuote ? ORIGINAL_SOURCE_ID : undefined,
        sourceLabel: found.sourceQuote ? ORIGINAL_SOURCE_LABEL : undefined,
        quoteSpan: null,
        quoteVerified: false,
        validationNote: 'Extracted via server-side Gemini AI; verified against exact source text.',
        isManuallyEdited: false,
      };
    });

    const quoteCheck = enforceNoQuoteNoConfirmed(candidate, assembled);
    const vagueCheck = enforceNoVagueConfirmed(quoteCheck.requirements);
    sendJson(res, 200, {
      provider: 'gemini',
      model,
      requirements: vagueCheck.requirements,
      downgradedCount: quoteCheck.downgradedCount + vagueCheck.vagueDowngradedCount,
    });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Unexpected server error.',
      code: 'INTERNAL_ERROR',
    });
  }
}
