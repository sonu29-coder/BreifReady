import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { handleGeminiExtractRequest } from './server/geminiExtractHandler.ts';

function readNodeEnv(): Record<string, string | undefined> {
  const proc = (
    globalThis as unknown as {
      process?: { env?: Record<string, string | undefined>; cwd?: () => string };
    }
  ).process;
  return proc?.env ?? {};
}

function getCwd(): string {
  const proc = (
    globalThis as unknown as {
      process?: { cwd?: () => string };
    }
  ).process;
  return proc?.cwd?.() ?? '.';
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

interface NodeReqLike {
  method?: string;
  on: (event: string, listener: (chunk?: Uint8Array | string) => void) => void;
}

function briefReadyApiPlugin(mode: string): Plugin {
  const env = loadEnv(mode, getCwd(), '');

  const attachRoutes = (middlewares: Connect.Server) => {
    middlewares.use('/api/health', (rawReq, res) => {
      const req = rawReq as unknown as NodeReqLike;
      if (req.method && req.method !== 'GET') {
        res.statusCode = 405;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Method not allowed' }));
        return;
      }

      const nodeEnv = readNodeEnv();
      const apiKey = (env.GEMINI_API_KEY ?? nodeEnv.GEMINI_API_KEY ?? '').trim();
      const model =
        (env.GEMINI_MODEL ?? nodeEnv.GEMINI_MODEL ?? '').trim() || 'gemini-3.5-flash-lite';

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          geminiConfigured: apiKey.length > 0,
          model: apiKey.length > 0 ? model : null,
        })
      );
    });

    middlewares.use('/api/extract', (rawReq, res) => {
      const req = rawReq as unknown as NodeReqLike;
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Method not allowed' }));
        return;
      }

      const chunks: Uint8Array[] = [];
      req.on('data', (chunk) => {
        if (typeof chunk === 'string') {
          chunks.push(new TextEncoder().encode(chunk));
        } else if (chunk) {
          chunks.push(chunk);
        }
      });
      req.on('end', () => {
        let parsedBody: unknown = null;
        try {
          const decoded = new TextDecoder().decode(concatBytes(chunks));
          parsedBody = JSON.parse(decoded);
        } catch {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Invalid JSON request body.' }));
          return;
        }

        const nodeEnv = readNodeEnv();
        const apiKey = env.GEMINI_API_KEY ?? nodeEnv.GEMINI_API_KEY;
        const model = env.GEMINI_MODEL ?? nodeEnv.GEMINI_MODEL;

        void handleGeminiExtractRequest(parsedBody, { apiKey, model }).then((result) => {
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(result.body));
        });
      });
    });
  };

  return {
    name: 'briefready-server-api',
    configureServer(server) {
      attachRoutes(server.middlewares);
    },
    configurePreviewServer(server) {
      attachRoutes(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), briefReadyApiPlugin(mode)],
}));
