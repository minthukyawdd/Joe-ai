import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  streamChatResponse,
  type ChatTurnInput,
  type LanguagePreference,
} from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function validateMessages(raw: unknown): raw is ChatTurnInput[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 60) {
    return false;
  }
  return raw.every(
    (item) =>
      item &&
      typeof item === 'object' &&
      (item.role === 'user' || item.role === 'assistant') &&
      typeof item.content === 'string' &&
      item.content.trim().length > 0 &&
      item.content.length <= 24000
  );
}

function normalizeLanguage(raw: unknown): LanguagePreference {
  if (raw === 'my' || raw === 'en' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

function formatErrorMessage(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : 'Unexpected server error.';
  if (
    rawMessage.includes('GEMINI_API_KEY is not configured') ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 500,
      message:
        'Gemini API key is missing or invalid. Please configure GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 502,
    message: rawMessage || 'Unable to reach Gemini right now. Please try again.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'joe-ai-agent' });
  });

  app.post('/api/chat', async (req, res) => {
    const { messages, language } = req.body ?? {};

    if (!validateMessages(messages)) {
      res.status(400).json({
        error: 'Please enter a valid message before sending.',
      });
      return;
    }

    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== 'user') {
      res.status(400).json({
        error: 'The latest message must come from the user.',
      });
      return;
    }

    const langPref = normalizeLanguage(language);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    try {
      let streamedAny = false;
      for await (const chunk of streamChatResponse(messages, langPref)) {
        if (abortController.signal.aborted) {
          break;
        }
        streamedAny = true;
        res.write(`data: ${JSON.stringify({ type: 'delta', text: chunk })}\n\n`);
      }

      if (!abortController.signal.aborted && !res.writableEnded) {
        if (!streamedAny) {
          res.write(
            `data: ${JSON.stringify({
              type: 'error',
              error: 'No response was generated. Please retry.',
            })}\n\n`
          );
        } else {
          res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        }
      }
    } catch (err) {
      const { message } = formatErrorMessage(err);
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`);
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Joe AI Agent server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
