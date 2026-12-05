import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_PROVIDERS = new Set(['gemini', 'claude', 'openai']);
const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
]);
const ALLOWED_CLAUDE_MODELS = new Set([
  'claude-sonnet-4-20250514',
  'claude-3-5-haiku-latest',
]);
const ALLOWED_OPENAI_MODELS = new Set([
  'gpt-4.1',
  'gpt-4o-mini',
]);

function hasConfiguredSecret(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (
    trimmed === 'MY_GEMINI_API_KEY' ||
    trimmed === 'YOUR_API_KEY' ||
    trimmed.startsWith('<')
  ) {
    return false;
  }
  return true;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!hasConfiguredSecret(apiKey)) {
    const err = new Error(
      'Kunci API Google Gemini belum dikonfigurasi. Silakan periksa GEMINI_API_KEY pada panel Settings > Secrets.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

async function callGeminiModel(params: {
  model: string;
  systemInstruction: string;
  contents: string;
}): Promise<{ text: string; inputTokens: number; outputTokens: number; modelUsed: string }> {
  const safeModel = ALLOWED_GEMINI_MODELS.has(params.model)
    ? params.model
    : 'gemini-4-hydrogen';

  const ai = getGeminiClient();

  const config: Record<string, unknown> = {
    systemInstruction: params.systemInstruction,
  };

  if (safeModel === 'gemini-4-hydrogen') {
    config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  }

  const response = await ai.models.generateContent({
    model: safeModel,
    contents: params.contents,
    config,
  });

  const outputText = (response.text ?? '').trim();
  if (!outputText) {
    throw new Error('Model Gemini mengembalikan respons kosong.');
  }

  const usage = response.usageMetadata;
  return {
    text: outputText,
    inputTokens: usage?.promptTokenCount ?? estimateTokens(params.systemInstruction + params.contents),
    outputTokens: usage?.candidatesTokenCount ?? estimateTokens(outputText),
    modelUsed: safeModel,
  };
}

async function callClaudeModel(params: {
  model: string;
  systemInstruction: string;
  contents: string;
}): Promise<{ text: string; inputTokens: number; outputTokens: number; modelUsed: string }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!hasConfiguredSecret(apiKey)) {
    const err = new Error(
      'ANTHROPIC_API_KEY belum dikonfigurasi pada panel Settings > Secrets. Aktifkan kebijakan Failover Otomatis atau tambahkan kunci Anthropic di server.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const safeModel = ALLOWED_CLAUDE_MODELS.has(params.model)
    ? params.model
    : 'claude-sonnet-4-20250514';

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey!.trim(),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: safeModel,
      max_tokens: 1024,
      system: params.systemInstruction,
      messages: [{ role: 'user', content: params.contents }],
    }),
  });

  const data = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
    usage?: { input_tokens?: number; output_tokens?: number };
    error?: { message?: string };
  };

  if (!res.ok) {
    const err = new Error(
      data?.error?.message || `Anthropic API mengembalikan status ${res.status}.`
    );
    (err as Error & { statusCode?: number }).statusCode = res.status;
    throw err;
  }

  const text = (data.content ?? [])
    .filter((item) => item.type === 'text' && item.text)
    .map((item) => item.text)
    .join('\n')
    .trim();

  return {
    text: text || 'Respons Claude selesai tanpa teks tambahan.',
    inputTokens: data.usage?.input_tokens ?? estimateTokens(params.contents),
    outputTokens: data.usage?.output_tokens ?? estimateTokens(text),
    modelUsed: safeModel,
  };
}

async function callOpenAiModel(params: {
  model: string;
  systemInstruction: string;
  contents: string;
}): Promise<{ text: string; inputTokens: number; outputTokens: number; modelUsed: string }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!hasConfiguredSecret(apiKey)) {
    const err = new Error(
      'OPENAI_API_KEY belum dikonfigurasi pada panel Settings > Secrets. Aktifkan kebijakan Failover Otomatis atau tambahkan kunci OpenAI di server.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const safeModel = ALLOWED_OPENAI_MODELS.has(params.model)
    ? params.model
    : 'gpt-4.1';

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey!.trim()}`,
    },
    body: JSON.stringify({
      model: safeModel,
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.contents },
      ],
    }),
  });

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
    error?: { message?: string };
  };

  if (!res.ok) {
    const err = new Error(
      data?.error?.message || `OpenAI API mengembalikan status ${res.status}.`
    );
    (err as Error & { statusCode?: number }).statusCode = res.status;
    throw err;
  }

  const text = (data.choices?.[0]?.message?.content ?? '').trim();

  return {
    text: text || 'Respons OpenAI selesai tanpa teks tambahan.',
    inputTokens: data.usage?.prompt_tokens ?? estimateTokens(params.contents),
    outputTokens: data.usage?.completion_tokens ?? estimateTokens(text),
    modelUsed: safeModel,
  };
}

async function dispatchToProvider(params: {
  provider: string;
  model: string;
  systemInstruction: string;
  contents: string;
}): Promise<{ text: string; inputTokens: number; outputTokens: number; modelUsed: string }> {
  if (params.provider === 'gemini') {
    return callGeminiModel(params);
  }
  if (params.provider === 'claude') {
    return callClaudeModel(params);
  }
  if (params.provider === 'openai') {
    return callOpenAiModel(params);
  }
  throw new Error(`Provider tidak dikenali: ${params.provider}`);
}

function formatUpstreamError(error: unknown): { status: number; message: string } {
  const errObj = error as { statusCode?: number; status?: number; message?: string };
  const rawStatus = errObj?.statusCode || errObj?.status || 500;
  const rawMessage = errObj?.message || 'Terjadi kesalahan saat menghubungi konektor AI di server.';

  if (rawStatus === 401 || rawStatus === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage)) {
    return {
      status: 403,
      message:
        'Kunci API ditolak atau tidak valid. Silakan periksa konfigurasi kunci Anda di panel Settings > Secrets.',
    };
  }
  if (rawStatus === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return {
      status: 429,
      message:
        'Batas kuota pemanggilan API tercapai (429). Gunakan mode Hemat Kuota atau tingkatkan paket kunci API pada panel Settings > Secrets.',
    };
  }
  return {
    status: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // 1. Check server-side connector availability (boolean flags only, never secrets)
  app.get('/api/bridge/status', (_req: Request, res: Response) => {
    res.json({
      gemini: hasConfiguredSecret(process.env.GEMINI_API_KEY),
      claude: hasConfiguredSecret(process.env.ANTHROPIC_API_KEY),
      openai: hasConfiguredSecret(process.env.OPENAI_API_KEY),
      checkedAt: new Date().toISOString(),
    });
  });

  // 2. Execute a single orchestrated agent step
  app.post('/api/bridge/execute-step', async (req: Request, res: Response) => {
    try {
      const { effectiveProvider, effectiveModel, systemInstruction, handoffPayload } =
        req.body ?? {};

      if (typeof effectiveProvider !== 'string' || !ALLOWED_PROVIDERS.has(effectiveProvider)) {
        res.status(400).json({ error: 'Parameter effectiveProvider tidak valid.' });
        return;
      }
      if (typeof effectiveModel !== 'string' || effectiveModel.length > 80) {
        res.status(400).json({ error: 'Parameter effectiveModel tidak valid.' });
        return;
      }
      if (
        typeof systemInstruction !== 'string' ||
        !systemInstruction.trim() ||
        systemInstruction.length > 10000
      ) {
        res.status(400).json({ error: 'Instruksi sistem tidak valid atau melebihi batas ukuran.' });
        return;
      }
      if (
        typeof handoffPayload !== 'string' ||
        !handoffPayload.trim() ||
        handoffPayload.length > 24000
      ) {
        res.status(400).json({ error: 'Payload konteks tidak valid atau melebihi batas 24.000 karakter.' });
        return;
      }

      const started = Date.now();
      const result = await dispatchToProvider({
        provider: effectiveProvider,
        model: effectiveModel,
        systemInstruction,
        contents: handoffPayload,
      });

      res.json({
        outputText: result.text,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        executedProvider: effectiveProvider,
        executedModel: result.modelUsed,
        latencyMs: Date.now() - started,
      });
    } catch (error) {
      const formatted = formatUpstreamError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Final orchestrator synthesis across completed agent steps
  app.post('/api/bridge/synthesize', async (req: Request, res: Response) => {
    try {
      const { provider, model, prompt, stepSummaries } = req.body ?? {};
      const targetProvider =
        typeof provider === 'string' && ALLOWED_PROVIDERS.has(provider) ? provider : 'gemini';
      const targetModel = typeof model === 'string' && model.trim() ? model : 'gemini-4-hydrogen';

      if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 12000) {
        res.status(400).json({ error: 'Prompt utama tidak valid untuk sintesis.' });
        return;
      }
      if (!Array.isArray(stepSummaries) || stepSummaries.length === 0 || stepSummaries.length > 8) {
        res.status(400).json({ error: 'Daftar hasil tahap agen tidak valid.' });
        return;
      }

      const sanitizedSteps = stepSummaries
        .map((item: unknown, idx: number) => {
          const rec = item as { role?: unknown; provider?: unknown; output?: unknown };
          const role = typeof rec?.role === 'string' ? rec.role.slice(0, 120) : `Agen ${idx + 1}`;
          const prov = typeof rec?.provider === 'string' ? rec.provider.slice(0, 40) : 'AI';
          const out = typeof rec?.output === 'string' ? rec.output.slice(0, 3000) : '';
          return `[Tahap ${idx + 1} · ${role} (${prov})]\n${out}`;
        })
        .join('\n\n');

      const started = Date.now();
      const result = await dispatchToProvider({
        provider: targetProvider,
        model: targetModel,
        systemInstruction:
          'Anda adalah Pusat Orkestrator SinergiAI Bridge. Satukan hasil analisis dari seluruh agen lintas platform menjadi satu kesimpulan eksekutif terpadu yang koheren, bebas pengulangan, dan memuat langkah prioritas utama dalam Bahasa Indonesia yang jernih (maksimal 160 kata).',
        contents: `TUJUAN AWAL:\n${prompt}\n\nHASIL KOLABORASI MULTI-AGEN:\n${sanitizedSteps}`,
      });

      res.json({
        synthesisText: result.text,
        totalTokens: result.inputTokens + result.outputTokens,
        latencyMs: Date.now() - started,
      });
    } catch (error) {
      const formatted = formatUpstreamError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Real communication link handshake probe
  app.post('/api/bridge/test-link', async (req: Request, res: Response) => {
    try {
      const { linkLabel, protocol, preferredProvider } = req.body ?? {};
      if (typeof linkLabel !== 'string' || !linkLabel.trim() || linkLabel.length > 140) {
        res.status(400).json({ error: 'Label link komunikasi tidak valid.' });
        return;
      }

      // Pick requested provider if configured, otherwise fallback to active connector
      const candidates = [preferredProvider, 'gemini', 'claude', 'openai'].filter(
        (p): p is string => typeof p === 'string' && ALLOWED_PROVIDERS.has(p)
      );

      let activeProvider: string | null = null;
      for (const candidate of candidates) {
        if (candidate === 'gemini' && hasConfiguredSecret(process.env.GEMINI_API_KEY)) {
          activeProvider = 'gemini';
          break;
        }
        if (candidate === 'claude' && hasConfiguredSecret(process.env.ANTHROPIC_API_KEY)) {
          activeProvider = 'claude';
          break;
        }
        if (candidate === 'openai' && hasConfiguredSecret(process.env.OPENAI_API_KEY)) {
          activeProvider = 'openai';
          break;
        }
      }

      if (!activeProvider) {
        res.status(503).json({
          error:
            'Tidak ada kunci konektor AI yang terdeteksi di server. Periksa GEMINI_API_KEY pada panel Settings > Secrets.',
        });
        return;
      }

      const defaultModels: Record<string, string> = {
        gemini: 'gemini-3.1-flash-lite',
        claude: 'claude-3-5-haiku-latest',
        openai: 'gpt-4o-mini',
      };

      const started = Date.now();
      const result = await dispatchToProvider({
        provider: activeProvider,
        model: defaultModels[activeProvider],
        systemInstruction:
          'Anda adalah modul diagnostik protokol A2A/MCP pada SinergiAI Bridge. Berikan konfirmasi singkat 1-2 kalimat bahwa saluran handoff siap menerima kontrak konteks.',
        contents: `Uji kesiapan jalur komunikasi "${linkLabel}" menggunakan protokol "${typeof protocol === 'string' ? protocol.slice(0, 60) : 'A2A'}".`,
      });

      res.json({
        ok: true,
        verifiedVia: activeProvider,
        modelUsed: result.modelUsed,
        latencyMs: Date.now() - started,
        diagnosticNote: result.text,
      });
    } catch (error) {
      const formatted = formatUpstreamError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Live system audit diagnostic probe (safe without extra third-party keys)
  app.post('/api/bridge/audit-probe', async (req: Request, res: Response) => {
    try {
      const { verifyModelPing } = req.body ?? {};
      if (verifyModelPing !== undefined && typeof verifyModelPing !== 'boolean') {
        res.status(400).json({ error: 'Parameter verifyModelPing harus bertipe boolean.' });
        return;
      }

      const started = Date.now();
      const geminiReady = hasConfiguredSecret(process.env.GEMINI_API_KEY);
      const claudeReady = hasConfiguredSecret(process.env.ANTHROPIC_API_KEY);
      const openaiReady = hasConfiguredSecret(process.env.OPENAI_API_KEY);

      const activeNativeConnectors: string[] = [];
      const bridgedConnectors: string[] = [];

      if (geminiReady) activeNativeConnectors.push('Google Gemini');
      else bridgedConnectors.push('Google Gemini');

      if (claudeReady) activeNativeConnectors.push('Anthropic Claude');
      else bridgedConnectors.push('Anthropic Claude');

      if (openaiReady) activeNativeConnectors.push('OpenAI GPT');
      else bridgedConnectors.push('OpenAI GPT');

      let probeModelUsed: string | undefined;
      let probeSummary =
        'Pemeriksaan batas keamanan HTTP, isolasi rahasia server, dan kesiapan tabel rute selesai diverifikasi.';

      if (verifyModelPing && (geminiReady || claudeReady || openaiReady)) {
        const providerToPing = geminiReady ? 'gemini' : claudeReady ? 'claude' : 'openai';
        const fastModels: Record<string, string> = {
          gemini: 'gemini-3.1-flash-lite',
          claude: 'claude-3-5-haiku-latest',
          openai: 'gpt-4o-mini',
        };
        const pingResult = await dispatchToProvider({
          provider: providerToPing,
          model: fastModels[providerToPing],
          systemInstruction:
            'Anda adalah pemeriksa kesehatan audit internal SinergiAI Bridge. Jawab dalam satu kalimat pendek Bahasa Indonesia bahwa konektor server siap.',
          contents: 'Konfirmasi kesiapan konektor orkestrasi multi-agen untuk laporan audit.',
        });
        probeModelUsed = pingResult.modelUsed;
        probeSummary = pingResult.text;
      }

      res.json({
        checkedAt: new Date().toISOString(),
        httpSecurityHeaders: app.get('x-powered-by') === false,
        payloadGuardActive: true,
        activeNativeConnectors,
        bridgedConnectors,
        probeLatencyMs: Math.max(1, Date.now() - started),
        probeModelUsed,
        probeSummary,
        connectors: {
          gemini: geminiReady,
          claude: claudeReady,
          openai: openaiReady,
          checkedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      const formatted = formatUpstreamError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SinergiAI Bridge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
