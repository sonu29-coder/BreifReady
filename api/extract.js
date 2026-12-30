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

    const model = (process.env.GEMINI_MODEL || '').trim() || DEFAULT_GEMINI_MODEL;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    let upstream;
    try {
      upstream = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
          contents: [{ role: 'user', parts: [{ text: candidate }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
          },
        }),
      });
    } catch {
      sendJson(res, 502, {
        error: 'Could not reach the Gemini API from the server.',
        code: 'UPSTREAM_NETWORK_ERROR',
      });
      return;
    }

    if (!upstream.ok) {
      let upstreamMessage = '';
      try {
        const errJson = await upstream.json();
        if (typeof errJson?.error?.message === 'string') {
          upstreamMessage = errJson.error.message.trim().slice(0, 220);
        }
      } catch {
        upstreamMessage = '';
      }
      const detail = upstreamMessage ? ` (${upstreamMessage})` : '';
      sendJson(res, 502, {
        error: `Gemini API returned HTTP ${upstream.status}${detail}.`,
        code: 'UPSTREAM_ERROR',
      });
      return;
    }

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

    const { requirements, downgradedCount } = enforceNoQuoteNoConfirmed(candidate, assembled);
    sendJson(res, 200, {
      provider: 'gemini',
      model,
      requirements,
      downgradedCount,
    });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Unexpected server error.',
      code: 'INTERNAL_ERROR',
    });
  }
}
