interface HealthRequest {
  method?: string;
}

interface HealthResponse {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (data?: string) => void;
}

/**
 * Vercel-compatible health check reporting whether server-side Gemini is configured.
 * Never exposes API key values.
 */
export default function handler(req: HealthRequest, res: HealthResponse): void {
  if (req.method && req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const model = (process.env.GEMINI_MODEL ?? '').trim() || 'gemini-3.5-flash-lite';

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      geminiConfigured: apiKey.length > 0,
      model: apiKey.length > 0 ? model : null,
    })
  );
}
