import { ORIGINAL_SOURCE_ID, ORIGINAL_SOURCE_LABEL, TO_BE_CONFIRMED } from '../src/config/examples.ts';
import { REQUIREMENT_CATEGORIES } from '../src/config/requirementCategories.ts';
import { enforceNoQuoteNoConfirmed } from '../src/lib/quoteValidator.ts';
import { enforceNoVagueConfirmed } from '../src/lib/vagueGuard.ts';
import { ExtractionOutputContractSchema } from '../src/lib/schemaValidator.ts';
import type { RequirementItem } from '../src/types/brief.ts';

export interface GeminiHandlerOptions {
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}

export interface GeminiHandlerResponse {
  status: number;
  body: Record<string, unknown>;
}

const MAX_REQUEST_LENGTH = 20_000;
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
];
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildSystemPrompt(): string {
  const categoryList = REQUIREMENT_CATEGORIES.map((c) => `${c.id} (${c.label})`).join(', ');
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

function mapContractToRequirements(
  rawRequest: string,
  parsedRequirements: Array<{
    category: RequirementItem['category'];
    statement: string;
    status: RequirementItem['status'];
    sourceQuote: string | null;
  }>
): { requirements: RequirementItem[]; downgradedCount: number } {
  const byCategory = new Map(parsedRequirements.map((item) => [item.category, item]));

  const assembled: RequirementItem[] = REQUIREMENT_CATEGORIES.map((category) => {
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

  const quoteValidated = enforceNoQuoteNoConfirmed(rawRequest, assembled);
  const vagueValidated = enforceNoVagueConfirmed(quoteValidated.requirements);
  return {
    requirements: vagueValidated.requirements,
    downgradedCount: quoteValidated.downgradedCount + vagueValidated.vagueDowngradedCount,
  };
}

/**
 * Pure server-side handler for optional Gemini extraction.
 * Reads API key solely from server options/env — never from client requests.
 */
export async function handleGeminiExtractRequest(
  rawBody: unknown,
  options: GeminiHandlerOptions = {}
): Promise<GeminiHandlerResponse> {
  const apiKey = (options.apiKey ?? '').trim();
  if (!apiKey) {
    return {
      status: 503,
      body: {
        error:
          'Server Gemini API key is not configured. Set GEMINI_API_KEY in a server-side .env file to enable AI extraction.',
        code: 'GEMINI_NOT_CONFIGURED',
      },
    };
  }

  const candidate =
    typeof rawBody === 'object' && rawBody !== null
      ? (rawBody as { rawRequest?: unknown }).rawRequest
      : undefined;

  if (typeof candidate !== 'string' || candidate.trim().length === 0) {
    return {
      status: 400,
      body: {
        error: 'rawRequest must be a non-empty string.',
        code: 'INVALID_REQUEST',
      },
    };
  }

  if (candidate.length > MAX_REQUEST_LENGTH) {
    return {
      status: 400,
      body: {
        error: `rawRequest exceeds the ${MAX_REQUEST_LENGTH}-character limit.`,
        code: 'REQUEST_TOO_LARGE',
      },
    };
  }

  const preferredModel = (options.model ?? '').trim() || DEFAULT_GEMINI_MODEL;
  const fetchFn = options.fetchImpl ?? fetch;
  const models = [preferredModel, ...FALLBACK_MODELS.filter((m) => m !== preferredModel)];
  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: buildSystemPrompt() }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: candidate }],
      },
    ],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
    },
  });

  let upstream: Response | null = null;
  let model = preferredModel;

  for (const currentModel of models) {
    model = currentModel;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:generateContent`;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        upstream = await fetchFn(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: requestBody,
        });
      } catch {
        upstream = null;
      }

      if (upstream && upstream.ok) break;

      const status = upstream ? upstream.status : 0;
      if (attempt === 0 && (status === 429 || status === 503)) {
        await delay(options.fetchImpl ? 0 : 600);
        continue;
      }
      if (status === 404 || RETRYABLE_STATUSES.has(status) || status === 0) {
        break;
      }
      // Non-retryable error (e.g., 401/403)
      attempt = 2;
      break;
    }

    if (upstream && upstream.ok) break;
    if (upstream && !RETRYABLE_STATUSES.has(upstream.status) && upstream.status !== 404) {
      break;
    }
  }

  if (!upstream) {
    return {
      status: 502,
      body: {
        error: 'AI Helper is temporarily unreachable.',
        code: 'UPSTREAM_NETWORK_ERROR',
      },
    };
  }

  if (!upstream.ok) {
    let upstreamMessage = '';
    try {
      const errJson = (await upstream.json()) as {
        error?: { message?: string };
      };
      if (typeof errJson.error?.message === 'string') {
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
    return {
      status: 502,
      body: {
        error:
          code === 'UPSTREAM_BUSY'
            ? 'AI Helper is busy right now.'
            : `Gemini API returned HTTP ${upstream.status}${detail}.`,
        code,
      },
    };
  }

  let textOutput: string | undefined;
  try {
    const json = (await upstream.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    textOutput = json.candidates?.[0]?.content?.parts?.[0]?.text;
  } catch {
    return {
      status: 502,
      body: {
        error: 'Gemini returned an unreadable response payload.',
        code: 'INVALID_UPSTREAM_PAYLOAD',
      },
    };
  }

  if (!textOutput) {
    return {
      status: 502,
      body: {
        error: 'Gemini returned an empty extraction result.',
        code: 'EMPTY_UPSTREAM_PAYLOAD',
      },
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(textOutput);
  } catch {
    return {
      status: 422,
      body: {
        error: 'Gemini output was not valid JSON. Strict validation rejected it.',
        code: 'INVALID_JSON',
      },
    };
  }

  const validated = ExtractionOutputContractSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      status: 422,
      body: {
        error: 'Gemini JSON output did not match the strict BriefReady schema.',
        code: 'SCHEMA_VALIDATION_FAILED',
      },
    };
  }

  const { requirements, downgradedCount } = mapContractToRequirements(
    candidate,
    validated.data.requirements
  );

  return {
    status: 200,
    body: {
      provider: 'gemini',
      model,
      requirements,
      downgradedCount,
    },
  };
}
