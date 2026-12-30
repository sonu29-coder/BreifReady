import { describe, expect, it } from 'vitest';
import { handleGeminiExtractRequest } from '../../server/geminiExtractHandler.ts';
import type { RequirementItem } from '../types/brief.ts';

function mockFetchReturning(status: number, payload: unknown): typeof fetch {
  return (async () =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch;
}

describe('server geminiExtractHandler', () => {
  it('returns 503 when server GEMINI_API_KEY is missing', async () => {
    const res = await handleGeminiExtractRequest(
      { rawRequest: 'Build a modern website quickly.' },
      { apiKey: '' }
    );
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('GEMINI_NOT_CONFIGURED');
  });

  it('rejects empty and oversized requests with 400', async () => {
    const emptyRes = await handleGeminiExtractRequest(
      { rawRequest: '   ' },
      { apiKey: 'test-key' }
    );
    expect(emptyRes.status).toBe(400);

    const bigRes = await handleGeminiExtractRequest(
      { rawRequest: 'a'.repeat(21_000) },
      { apiKey: 'test-key' }
    );
    expect(bigRes.status).toBe(400);
  });

  it('rejects invalid JSON schema output from Gemini with 422', async () => {
    const res = await handleGeminiExtractRequest(
      { rawRequest: 'Build a website.' },
      {
        apiKey: 'test-key',
        fetchImpl: mockFetchReturning(200, {
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ wrongKey: [] }) }],
              },
            },
          ],
        }),
      }
    );
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('SCHEMA_VALIDATION_FAILED');
  });

  it('downgrades hallucinated unverified quotes from CONFIRMED to UNCLEAR', async () => {
    const rawRequest = 'Build a modern website quickly.';
    const res = await handleGeminiExtractRequest(
      { rawRequest },
      {
        apiKey: 'test-key',
        fetchImpl: mockFetchReturning(200, {
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      requirements: [
                        {
                          category: 'goal',
                          statement: 'Build a modern website',
                          status: 'CONFIRMED',
                          sourceQuote: 'Build a modern website',
                        },
                        {
                          category: 'budget',
                          statement: '$10,000 fixed budget',
                          status: 'CONFIRMED',
                          sourceQuote: '$10,000 fixed budget',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }
    );

    expect(res.status).toBe(200);
    expect(res.body.downgradedCount).toBe(1);
    const reqs = res.body.requirements as RequirementItem[];

    const goal = reqs.find((r) => r.category === 'goal')!;
    expect(goal.status).toBe('CONFIRMED');
    expect(goal.quoteVerified).toBe(true);

    const budget = reqs.find((r) => r.category === 'budget')!;
    expect(budget.status).toBe('UNCLEAR');
    expect(budget.originalStatus).toBe('CONFIRMED');
    expect(budget.quoteVerified).toBe(false);
  });
});
