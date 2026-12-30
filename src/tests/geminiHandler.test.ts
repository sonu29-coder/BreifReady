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
    const rawRequest = 'Build a 5-page portfolio website quickly.';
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
                          statement: 'Build a 5-page portfolio website',
                          status: 'CONFIRMED',
                          sourceQuote: 'Build a 5-page portfolio website',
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

  it('downgrades bare generic nouns and fuzzy words even when quote matches verbatim', async () => {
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
                          sourceQuote: 'modern',
                        },
                        {
                          category: 'platform',
                          statement: 'Website',
                          status: 'CONFIRMED',
                          sourceQuote: 'website',
                        },
                        {
                          category: 'timeline',
                          statement: 'Quick delivery',
                          status: 'CONFIRMED',
                          sourceQuote: 'quickly',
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
    expect(res.body.downgradedCount).toBe(3);
    const reqs = res.body.requirements as RequirementItem[];
    expect(reqs.find((r) => r.category === 'goal')?.status).toBe('UNCLEAR');
    expect(reqs.find((r) => r.category === 'platform')?.status).toBe('UNCLEAR');
    expect(reqs.find((r) => r.category === 'timeline')?.status).toBe('UNCLEAR');
  });

  it('retries automatically on a temporary 503 spike and succeeds', async () => {
    let calls = 0;
    const flakyFetch: typeof fetch = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(
          JSON.stringify({ error: { message: 'High demand' } }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      requirements: [
                        {
                          category: 'timeline',
                          statement: 'Launch wording is vague',
                          status: 'UNCLEAR',
                          sourceQuote: 'quickly',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const res = await handleGeminiExtractRequest(
      { rawRequest: 'Build a modern website quickly.' },
      { apiKey: 'test-key', fetchImpl: flakyFetch }
    );

    expect(calls).toBe(2);
    expect(res.status).toBe(200);
    const reqs = res.body.requirements as RequirementItem[];
    expect(reqs.find((r) => r.category === 'timeline')?.status).toBe('UNCLEAR');
  });
});
