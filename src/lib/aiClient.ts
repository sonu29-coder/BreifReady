import { z } from 'zod';
import { enforceNoQuoteNoConfirmed } from './quoteValidator.ts';
import { enforceNoVagueConfirmed } from './vagueGuard.ts';
import { RequirementItemSchema } from './schemaValidator.ts';
import type { RequirementItem } from '../types/brief.ts';

export interface ServerAiStatus {
  checked: boolean;
  geminiConfigured: boolean;
  model: string | null;
}

const ServerHealthSchema = z.object({
  geminiConfigured: z.boolean(),
  model: z.string().nullable().optional(),
});

const ServerExtractSuccessSchema = z.object({
  provider: z.literal('gemini'),
  model: z.string(),
  requirements: z.array(RequirementItemSchema),
  downgradedCount: z.number().int().nonnegative(),
});

export interface AiExtractionSuccess {
  ok: true;
  provider: 'gemini';
  model: string;
  requirements: RequirementItem[];
  downgradedCount: number;
}

export interface AiExtractionFailure {
  ok: false;
  error: string;
  code: string;
}

export async function checkServerAiStatus(): Promise<ServerAiStatus> {
  try {
    const res = await fetch('/api/health', { method: 'GET' });
    if (!res.ok) {
      return { checked: true, geminiConfigured: false, model: null };
    }
    const parsed = ServerHealthSchema.safeParse(await res.json());
    if (!parsed.success) {
      return { checked: true, geminiConfigured: false, model: null };
    }
    return {
      checked: true,
      geminiConfigured: parsed.data.geminiConfigured,
      model: parsed.data.model ?? null,
    };
  } catch {
    return { checked: true, geminiConfigured: false, model: null };
  }
}

/**
 * Calls the secure server-side Gemini endpoint (/api/extract).
 * Validates the response strictly with Zod AND re-verifies every quote verbatim
 * client-side before trusting any CONFIRMED label.
 * Never handles or stores API keys in the browser.
 */
export async function requestServerGeminiExtraction(
  rawRequest: string
): Promise<AiExtractionSuccess | AiExtractionFailure> {
  try {
    const res = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawRequest }),
    });

    const data: unknown = await res.json().catch(() => null);

    if (!res.ok) {
      const msg =
        typeof data === 'object' &&
        data !== null &&
        'error' in data &&
        typeof (data as { error: unknown }).error === 'string'
          ? (data as { error: string }).error
          : `Server returned HTTP ${res.status}.`;
      const code =
        typeof data === 'object' &&
        data !== null &&
        'code' in data &&
        typeof (data as { code: unknown }).code === 'string'
          ? (data as { code: string }).code
          : 'SERVER_ERROR';
      return { ok: false, error: msg, code };
    }

    const parsed = ServerExtractSuccessSchema.safeParse(data);
    if (!parsed.success) {
      return {
        ok: false,
        error: 'Server response did not match the strict BriefReady schema.',
        code: 'CLIENT_SCHEMA_VALIDATION_FAILED',
      };
    }

    // Second independent zero-hallucination + fuzzy-word gate on the client
    const { requirements: quoteChecked, downgradedCount } = enforceNoQuoteNoConfirmed(
      rawRequest,
      parsed.data.requirements
    );
    const { requirements, vagueDowngradedCount } = enforceNoVagueConfirmed(quoteChecked);

    return {
      ok: true,
      provider: parsed.data.provider,
      model: parsed.data.model,
      requirements,
      downgradedCount: Math.max(
        parsed.data.downgradedCount,
        downgradedCount + vagueDowngradedCount
      ),
    };
  } catch {
    return {
      ok: false,
      error: 'Could not reach /api/extract. Falling back to rule-based extraction.',
      code: 'NETWORK_ERROR',
    };
  }
}
