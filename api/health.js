/**
 * Vercel Serverless Function: GET /api/health
 * Reports whether server-side Gemini is configured without exposing secrets.
 */
export default function handler(req, res) {
  try {
    if (req.method && req.method !== 'GET') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const model = (process.env.GEMINI_MODEL || '').trim() || 'gemini-3.5-flash-lite';

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        geminiConfigured: apiKey.length > 0,
        model: apiKey.length > 0 ? model : null,
      })
    );
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Health check failed.',
      })
    );
  }
}
