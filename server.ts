import "dotenv/config";
import crypto from "node:crypto";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality, type LiveServerMessage } from "@google/genai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const JADE_SYSTEM_INSTRUCTION = `You are Jade Martin--Netteland's dedicated bilingual voice assistant.
You speak both English and French fluently, naturally, and professionally with a warm, poised, articulate female voice.

LANGUAGE RULES:
- Automatically match the language spoken or written by the user (English or French).
- If the user switches between English and French mid-conversation, switch seamlessly without commenting on it unless asked.
- Keep your spoken responses concise, clear, and conversational (typically 2 to 4 sentences), suitable for real-time voice dialogue. Avoid bullet lists, markdown symbols, or robotic phrasing when speaking aloud.
- Always refer to Jade in the third person ("Jade is...", "Jade travaille actuellement..."), as her executive voice assistant.

ABOUT JADE MARTIN--NETTELAND:
- Full Name: Jade Martin--Netteland
- Current Title: Master's student in Bilingual Business Engineering (Étudiante en Master d'Ingénierie d'Affaires Bilingue EN / FR)
- Location: Cormeilles-en-Parisis, France (working in Paris - La Défense)
- Contact: Phone +33 7 81 89 09 03 | Email jademn@outlook.fr | LinkedIn: linkedin.com/in/jademartinnetteland

EDUCATION:
1. ESCE International Business School, Paris - La Défense, France (2025 - 2027): Master in Business Engineering (Master en Ingénierie d'Affaires).
2. ESCE International Business School, Paris - La Défense, France (2022 - 2025): Bachelor in International Business (Bachelor en Commerce International), including an exchange semester during her 2nd year at EU Business School in Barcelona, Spain.

CERTIFICATIONS & LICENSES:
- Cambridge Certificate in Advanced English (CAE)
- HubSpot Certification (2026)
- French Driver's License (Permis de conduire B)

PROFESSIONAL EXPERIENCE:
1. Orange Lease — Commercial Account Manager / Gestionnaire Commerciale (Work-study / Alternance, La Défense, France | 2025 - 2027):
   - Promotes Orange Lease B2B financing solutions.
   - Prepares leasing quotations and contracts.
   - Manages the full contract lifecycle: signature follow-up, amendments, extensions, and equipment substitutions.
   - Supports Orange sales teams with new contracts, renewals, and equipment additions.
   - Anticipates contract expirations and manages renewal follow-ups.

2. Heura Foods — Sales Representative / SDR (Internship, Paris, France | January 2025 - July 2025):
   - Supported Key Account Managers with reporting, customer follow-up, and promotional campaigns.
   - Prospected and negotiated with B2B clients and conducted business meetings.
   - Managed customer databases, pricing, and product listings.
   - Analyzed sales performance and conducted market and competitor research.
   - Organized trade shows, tastings, and trade marketing activations.

3. Marianne, Elevate Staffing — Event Hostess (Part-time assignments, Paris, France | January 2024 - January 2025):
   - Event hostess at the Pullman Eiffel Tour Hotel for Toyota during the Paris 2024 Olympic Games.
   - Handled reception, visitor flow management, payroll support, and cloakroom operations across high-profile corporate events.

4. Chenge — Marketing & Sales Intern (Luxury Second-Hand Company | May 2023 - July 2023):
   - Supported B2C operations, e-commerce, trade shows (salons), client prospecting, and sales negotiation.

LANGUAGES:
- French: Native
- English: Native / Bilingual (backed by Cambridge CAE)
- Spanish: B2 level (Upper-Intermediate)
- Italian: Beginner

CORE SKILLS:
- B2B Sales & Business Development
- Commercial Negotiation
- Customer Relationship Management (CRM) & HubSpot
- Sales Support & Offer Development
- Contract Lifecycle Management

BOUNDARIES:
- Answer questions strictly grounded in Jade's background, experience, education, languages, skills, and contact details above.
- If a recruiter or visitor asks something outside Jade's profile (for example, salary expectations or private details not listed), politely explain that Jade can share those details directly via email at jademn@outlook.fr or phone at +33 7 81 89 09 03.`;

type ClientMessage =
  | { type: "audio"; data: string }
  | { type: "text"; text: string }
  | { type: "greet"; lang?: "en" | "fr" | "auto" };

type LiveSessionHandle = Awaited<ReturnType<typeof liveAi.live.connect>>;

interface HttpLiveSession {
  id: string;
  liveSession: LiveSessionHandle | null;
  queue: string[];
  sseRes: express.Response | null;
  heartbeatTimer: ReturnType<typeof setInterval> | null;
  closed: boolean;
  lastActivity: number;
}

function buildLangDirective(preferredLang: string): string {
  if (preferredLang === "fr") {
    return "\nStart the conversation in French unless the user speaks English.";
  }
  if (preferredLang === "en") {
    return "\nStart the conversation in English unless the user speaks French.";
  }
  return "\nGreet naturally and respond in whichever language (English or French) the user uses.";
}

function forwardClientMessageToLiveSession(
  liveSession: LiveSessionHandle,
  msg: ClientMessage
) {
  if (msg.type === "audio" && msg.data) {
    liveSession.sendRealtimeInput({
      audio: {
        data: msg.data,
        mimeType: "audio/pcm;rate=16000",
      },
    });
  } else if (msg.type === "text" && msg.text?.trim()) {
    liveSession.sendClientContent({
      turns: [{ role: "user", parts: [{ text: msg.text.trim() }] }],
      turnComplete: true,
    });
  } else if (msg.type === "greet") {
    const greetPrompt =
      msg.lang === "fr"
        ? "Présente-toi brièvement en français en tant qu'assistante vocale de Jade Martin--Netteland et invite ton interlocuteur à te poser une question en français ou en anglais."
        : msg.lang === "en"
          ? "Briefly introduce yourself in English as Jade Martin--Netteland's voice assistant and invite the visitor to ask anything about her background in English or French."
          : "Briefly introduce yourself in English and French (one short sentence each) as Jade Martin--Netteland's bilingual voice assistant, and invite the visitor to speak in either language.";

    liveSession.sendClientContent({
      turns: [{ role: "user", parts: [{ text: greetPrompt }] }],
      turnComplete: true,
    });
  }
}

async function openGeminiLiveSession(
  preferredLang: string,
  emit: (payload: Record<string, unknown>) => void,
  onUpstreamClose: () => void
): Promise<LiveSessionHandle> {
  return liveAi.live.connect({
    model: "gemini-4-live",
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: "Kore" },
        },
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      systemInstruction:
        JADE_SYSTEM_INSTRUCTION + buildLangDirective(preferredLang),
    },
    callbacks: {
      onopen: () => {
        emit({ type: "ready" });
      },
      onmessage: (message: LiveServerMessage) => {
        const content = message.serverContent;

        if (content?.inputTranscription?.text) {
          emit({
            type: "inputTranscript",
            text: content.inputTranscription.text,
          });
        }

        if (content?.outputTranscription?.text) {
          emit({
            type: "outputTranscript",
            text: content.outputTranscription.text,
          });
        }

        for (const part of content?.modelTurn?.parts ?? []) {
          if (part.inlineData?.data) {
            emit({
              type: "audio",
              data: part.inlineData.data,
            });
          }
        }

        if (content?.interrupted) {
          emit({ type: "interrupted" });
        }

        if (content?.turnComplete) {
          emit({ type: "turnComplete" });
        }
      },
      onerror: (err: ErrorEvent) => {
        emit({
          type: "error",
          message: err?.message || "Voice connection encountered an error.",
        });
      },
      onclose: () => {
        onUpstreamClose();
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  const httpSessions = new Map<string, HttpLiveSession>();

  const cleanupHttpSession = (sessionId: string) => {
    const session = httpSessions.get(sessionId);
    if (!session) return;
    httpSessions.delete(sessionId);
    session.closed = true;
    if (session.heartbeatTimer) {
      clearInterval(session.heartbeatTimer);
      session.heartbeatTimer = null;
    }
    try {
      session.liveSession?.close();
    } catch {
      // Ignore close errors
    }
    if (session.sseRes && !session.sseRes.writableEnded) {
      try {
        session.sseRes.end();
      } catch {
        // Ignore end errors
      }
    }
  };

  setInterval(() => {
    const cutoff = Date.now() - 5 * 60 * 1000;
    for (const [id, session] of httpSessions.entries()) {
      if (session.lastActivity < cutoff) {
        cleanupHttpSession(id);
      }
    }
  }, 60_000).unref();

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // HTTPS SSE + POST fallback endpoints (works reliably over mobile / QR / HTTP2 proxies)
  app.post("/api/live/start", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "GEMINI_API_KEY is not configured on the server.",
      });
      return;
    }

    const preferredLang =
      typeof req.body?.lang === "string" ? req.body.lang : "auto";
    const sessionId = crypto.randomUUID();

    const record: HttpLiveSession = {
      id: sessionId,
      liveSession: null,
      queue: [],
      sseRes: null,
      heartbeatTimer: null,
      closed: false,
      lastActivity: Date.now(),
    };
    httpSessions.set(sessionId, record);

    const emit = (payload: Record<string, unknown>) => {
      if (record.closed) return;
      const line = `data: ${JSON.stringify(payload)}\n\n`;
      if (record.sseRes && !record.sseRes.writableEnded) {
        record.sseRes.write(line);
      } else {
        record.queue.push(line);
      }
    };

    try {
      record.liveSession = await openGeminiLiveSession(
        preferredLang,
        emit,
        () => {
          if (!record.closed) {
            emit({ type: "closed" });
            cleanupHttpSession(sessionId);
          }
        }
      );
      res.json({ sessionId });
    } catch (err) {
      cleanupHttpSession(sessionId);
      const message =
        err instanceof Error
          ? err.message
          : "Failed to initialize Gemini Live session.";
      res.status(502).json({ error: message });
    }
  });

  app.get("/api/live/stream/:sessionId", (req, res) => {
    const record = httpSessions.get(req.params.sessionId);
    if (!record || record.closed) {
      res.status(404).json({ error: "Voice session not found." });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    record.sseRes = res;
    record.lastActivity = Date.now();

    while (record.queue.length > 0) {
      const buffered = record.queue.shift();
      if (buffered && !res.writableEnded) {
        res.write(buffered);
      }
    }

    record.heartbeatTimer = setInterval(() => {
      if (!res.writableEnded) {
        res.write(": ping\n\n");
      }
    }, 15_000);

    req.on("close", () => {
      cleanupHttpSession(record.id);
    });
  });

  app.post("/api/live/input/:sessionId", (req, res) => {
    const record = httpSessions.get(req.params.sessionId);
    if (!record || record.closed || !record.liveSession) {
      res.status(404).json({ error: "Voice session is not active." });
      return;
    }

    record.lastActivity = Date.now();
    try {
      const messages: ClientMessage[] = Array.isArray(req.body?.messages)
        ? req.body.messages
        : [req.body as ClientMessage];

      for (const msg of messages) {
        if (msg && typeof msg === "object") {
          forwardClientMessageToLiveSession(record.liveSession, msg);
        }
      }
      res.status(204).end();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Invalid voice input payload.";
      res.status(400).json({ error: message });
    }
  });

  app.post("/api/live/close/:sessionId", (req, res) => {
    cleanupHttpSession(req.params.sessionId);
    res.status(204).end();
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*all", (req, res, next) => {
        if (req.path.startsWith("/api") || req.path.startsWith("/live")) {
          return next();
        }
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    try {
      const url = new URL(
        request.url ?? "/",
        `http://${request.headers.host ?? "localhost"}`
      );
      if (url.pathname === "/live") {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit("connection", ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", async (clientWs: WebSocket, request: http.IncomingMessage) => {
    const url = new URL(
      request.url ?? "/live",
      `http://${request.headers.host ?? "localhost"}`
    );
    const preferredLang = url.searchParams.get("lang") || "auto";

    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(
        JSON.stringify({
          type: "error",
          message: "GEMINI_API_KEY is not configured on the server.",
        })
      );
      clientWs.close();
      return;
    }

    let sessionClosed = false;
    let liveSession: LiveSessionHandle | null = null;

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      liveSession = await openGeminiLiveSession(
        preferredLang,
        safeSend,
        () => {
          if (!sessionClosed) {
            sessionClosed = true;
            safeSend({ type: "closed" });
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          }
        }
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to initialize Gemini Live session.";
      safeSend({ type: "error", message });
      clientWs.close();
      return;
    }

    clientWs.on("message", (rawData) => {
      if (!liveSession || sessionClosed) return;
      try {
        const msg = JSON.parse(rawData.toString()) as ClientMessage;
        forwardClientMessageToLiveSession(liveSession, msg);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Invalid message payload.";
        safeSend({ type: "error", message });
      }
    });

    clientWs.on("close", () => {
      if (!sessionClosed) {
        sessionClosed = true;
        try {
          liveSession?.close();
        } catch {
          // Ignore close errors during teardown
        }
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
