import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "error";

export type PreferredLanguage = "auto" | "en" | "fr";

export interface TranscriptEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  final: boolean;
}

type OutgoingPayload =
  | { type: "audio"; data: string }
  | { type: "text"; text: string }
  | { type: "greet"; lang: PreferredLanguage };

function createAudioContextSafe(preferredSampleRate: number): AudioContext {
  try {
    return new AudioContext({ sampleRate: preferredSampleRate });
  } catch {
    return new AudioContext();
  }
}

function downsampleBuffer(
  buffer: Float32Array,
  inputSampleRate: number,
  outputSampleRate: number
): Float32Array {
  if (inputSampleRate === outputSampleRate) {
    return buffer;
  }
  const ratio = inputSampleRate / outputSampleRate;
  const newLength = Math.round(buffer.length / ratio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;

  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function float32ToPcm16Base64(float32Data: Float32Array): string {
  const pcm16 = new Int16Array(float32Data.length);
  for (let i = 0; i < float32Data.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32Data[i]));
    pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const pcm16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    float32[i] = pcm16[i] / 32768;
  }
  return float32;
}

export function useLiveVoice() {
  const [connectionState, setConnectionState] =
    useState<VoiceConnectionState>("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [micAvailable, setMicAvailable] = useState(true);
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  const transportRef = useRef<"ws" | "sse" | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const sseSessionIdRef = useRef<string | null>(null);
  const sseQueueRef = useRef<OutgoingPayload[]>([]);
  const sseSendingRef = useRef<boolean>(false);
  const connectEpochRef = useRef<number>(0);

  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(false);
  const isConnectedRef = useRef<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const pendingTextRef = useRef<string | null>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const stopAllPlayback = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setIsAssistantSpeaking(false);
  }, []);

  const closeTransportOnly = useCallback(() => {
    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      if (
        ws.readyState === WebSocket.OPEN ||
        ws.readyState === WebSocket.CONNECTING
      ) {
        ws.close();
      }
    }

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    if (sseSessionIdRef.current) {
      const id = sseSessionIdRef.current;
      sseSessionIdRef.current = null;
      sseQueueRef.current = [];
      sseSendingRef.current = false;
      fetch(`/api/live/close/${encodeURIComponent(id)}`, {
        method: "POST",
        keepalive: true,
      }).catch(() => {});
    }

    transportRef.current = null;
    isConnectedRef.current = false;
  }, []);

  const cleanupResources = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    stopAllPlayback();

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
        processorRef.current.onaudioprocess = null;
      } catch {
        // Ignore disconnect errors
      }
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    inputAnalyserRef.current = null;
    outputAnalyserRef.current = null;
    isConnectedRef.current = false;
    setAudioLevel(0);
  }, [stopAllPlayback]);

  const disconnect = useCallback(() => {
    connectEpochRef.current += 1;
    closeTransportOnly();
    cleanupResources();
    setConnectionState("idle");
    setIsMuted(false);
  }, [cleanupResources, closeTransportOnly]);

  const flushSseQueue = useCallback(async () => {
    if (sseSendingRef.current) return;
    const sessionId = sseSessionIdRef.current;
    if (!sessionId || sseQueueRef.current.length === 0) return;

    sseSendingRef.current = true;
    try {
      while (sseQueueRef.current.length > 0 && sseSessionIdRef.current === sessionId) {
        const batch = sseQueueRef.current.splice(0, 8);
        await fetch(`/api/live/input/${encodeURIComponent(sessionId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: batch }),
        });
      }
    } catch {
      // Ignore transient flush failure when closing
    } finally {
      sseSendingRef.current = false;
    }
  }, []);

  const sendPayload = useCallback(
    (payload: OutgoingPayload) => {
      if (!isConnectedRef.current) return;

      if (
        transportRef.current === "ws" &&
        wsRef.current &&
        wsRef.current.readyState === WebSocket.OPEN
      ) {
        wsRef.current.send(JSON.stringify(payload));
        return;
      }

      if (transportRef.current === "sse" && sseSessionIdRef.current) {
        sseQueueRef.current.push(payload);
        void flushSseQueue();
      }
    },
    [flushSseQueue]
  );

  const appendTranscriptChunk = useCallback(
    (role: "user" | "assistant", text: string) => {
      if (!text) return;
      setTranscript((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === role && !last.final) {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...last,
            text: last.text + text,
          };
          return updated;
        }
        return [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            role,
            text,
            final: false,
          },
        ];
      });
    },
    []
  );

  const finalizeTurns = useCallback(() => {
    setTranscript((prev) =>
      prev.map((entry) => (entry.final ? entry : { ...entry, final: true }))
    );
  }, []);

  const playAudioChunk = useCallback((base64Data: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const float32 = base64Pcm16ToFloat32(base64Data);
    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(new Float32Array(float32), 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    if (outputAnalyserRef.current) {
      source.connect(outputAnalyserRef.current);
    } else {
      source.connect(ctx.destination);
    }

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(source);
    setIsAssistantSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setIsAssistantSpeaking(false);
      }
    };

    source.start(startAt);
  }, []);

  const startMeterLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    const dataArray = new Uint8Array(64);
    const tick = () => {
      let peak = 0;

      if (outputAnalyserRef.current && activeSourcesRef.current.size > 0) {
        outputAnalyserRef.current.getByteTimeDomainData(dataArray);
        for (let i = 0; i < dataArray.length; i++) {
          const deviation = Math.abs(dataArray[i] - 128) / 128;
          if (deviation > peak) peak = deviation;
        }
      } else if (inputAnalyserRef.current && !isMutedRef.current) {
        inputAnalyserRef.current.getByteTimeDomainData(dataArray);
        for (let i = 0; i < dataArray.length; i++) {
          const deviation = Math.abs(dataArray[i] - 128) / 128;
          if (deviation > peak) peak = deviation;
        }
      }

      setAudioLevel((prev) => prev * 0.72 + Math.min(1, peak * 2.4) * 0.28);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const handleServerEvent = useCallback(
    (
      msg: {
        type?: string;
        data?: string;
        text?: string;
        message?: string;
      },
      preferredLang: PreferredLanguage,
      greetOnConnect: boolean
    ) => {
      if (msg.type === "ready") {
        isConnectedRef.current = true;
        setConnectionState("connected");
        startMeterLoop();

        if (pendingTextRef.current) {
          const textToSend = pendingTextRef.current;
          pendingTextRef.current = null;
          setTranscript((prev) => [
            ...prev,
            {
              id: `${Date.now()}-user`,
              role: "user",
              text: textToSend,
              final: true,
            },
          ]);
          sendPayload({ type: "text", text: textToSend });
        } else if (greetOnConnect) {
          sendPayload({ type: "greet", lang: preferredLang });
        }
      } else if (msg.type === "audio" && msg.data) {
        playAudioChunk(msg.data);
      } else if (msg.type === "inputTranscript" && msg.text) {
        appendTranscriptChunk("user", msg.text);
      } else if (msg.type === "outputTranscript" && msg.text) {
        appendTranscriptChunk("assistant", msg.text);
      } else if (msg.type === "interrupted") {
        stopAllPlayback();
        finalizeTurns();
      } else if (msg.type === "turnComplete") {
        finalizeTurns();
      } else if (msg.type === "error") {
        setErrorMessage(msg.message || "Unable to maintain voice connection.");
        setConnectionState("error");
        closeTransportOnly();
        cleanupResources();
      } else if (msg.type === "closed") {
        closeTransportOnly();
        cleanupResources();
        setConnectionState((prev) => (prev === "error" ? "error" : "idle"));
      }
    },
    [
      appendTranscriptChunk,
      cleanupResources,
      closeTransportOnly,
      finalizeTurns,
      playAudioChunk,
      sendPayload,
      startMeterLoop,
      stopAllPlayback,
    ]
  );

  const connectViaSse = useCallback(
    async (
      epoch: number,
      preferredLang: PreferredLanguage,
      greetOnConnect: boolean
    ) => {
      try {
        const res = await fetch("/api/live/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lang: preferredLang }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          sessionId?: string;
          error?: string;
        };

        if (connectEpochRef.current !== epoch) {
          if (payload.sessionId) {
            fetch(`/api/live/close/${encodeURIComponent(payload.sessionId)}`, {
              method: "POST",
              keepalive: true,
            }).catch(() => {});
          }
          return;
        }

        if (!res.ok || !payload.sessionId) {
          throw new Error(
            payload.error || "Failed to start voice session over HTTPS."
          );
        }

        const sessionId = payload.sessionId;
        sseSessionIdRef.current = sessionId;
        transportRef.current = "sse";

        const es = new EventSource(
          `/api/live/stream/${encodeURIComponent(sessionId)}`
        );
        eventSourceRef.current = es;

        es.onmessage = (event) => {
          if (connectEpochRef.current !== epoch) return;
          try {
            const msg = JSON.parse(event.data);
            handleServerEvent(msg, preferredLang, greetOnConnect);
          } catch {
            // Ignore malformed SSE frames
          }
        };

        es.onerror = () => {
          if (connectEpochRef.current !== epoch) return;
          if (!isConnectedRef.current) {
            setErrorMessage("Voice connection could not be established. Please try again.");
            setConnectionState("error");
            closeTransportOnly();
            cleanupResources();
          }
        };
      } catch (err) {
        if (connectEpochRef.current !== epoch) return;
        const message =
          err instanceof Error
            ? err.message
            : "Could not connect to the voice assistant.";
        setErrorMessage(message);
        setConnectionState("error");
        closeTransportOnly();
        cleanupResources();
      }
    },
    [cleanupResources, closeTransportOnly, handleServerEvent]
  );

  const connect = useCallback(
    async (
      preferredLang: PreferredLanguage = "auto",
      options?: { initialText?: string; greetOnConnect?: boolean }
    ) => {
      if (
        connectionState === "connecting" ||
        connectionState === "connected"
      ) {
        return;
      }

      const epoch = ++connectEpochRef.current;
      const greetOnConnect = options?.greetOnConnect !== false;

      setErrorMessage(null);
      setConnectionState("connecting");
      pendingTextRef.current = options?.initialText ?? null;

      try {
        // Initialize & resume AudioContext synchronously inside user gesture for iOS Safari
        const outputCtx = createAudioContextSafe(24000);
        outputCtx.resume().catch(() => {});
        outputAudioCtxRef.current = outputCtx;
        const outputAnalyser = outputCtx.createAnalyser();
        outputAnalyser.fftSize = 128;
        outputAnalyser.connect(outputCtx.destination);
        outputAnalyserRef.current = outputAnalyser;

        let stream: MediaStream | null = null;
        if (navigator.mediaDevices?.getUserMedia) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: {
                channelCount: 1,
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
            });
            setMicAvailable(true);
          } catch {
            setMicAvailable(false);
          }
        } else {
          setMicAvailable(false);
        }

        if (connectEpochRef.current !== epoch) {
          stream?.getTracks().forEach((t) => t.stop());
          return;
        }

        if (stream) {
          mediaStreamRef.current = stream;
          const inputCtx = createAudioContextSafe(16000);
          inputCtx.resume().catch(() => {});
          inputAudioCtxRef.current = inputCtx;

          const source = inputCtx.createMediaStreamSource(stream);
          const inputAnalyser = inputCtx.createAnalyser();
          inputAnalyser.fftSize = 128;
          inputAnalyserRef.current = inputAnalyser;

          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          source.connect(inputAnalyser);
          inputAnalyser.connect(processor);
          processor.connect(inputCtx.destination);

          processor.onaudioprocess = (event) => {
            if (!isConnectedRef.current || isMutedRef.current) {
              return;
            }
            const channelData = event.inputBuffer.getChannelData(0);
            const resampled = downsampleBuffer(
              channelData,
              inputCtx.sampleRate,
              16000
            );
            const base64 = float32ToPcm16Base64(resampled);
            sendPayload({ type: "audio", data: base64 });
          };
        }

        // Try WebSocket first; if blocked by proxy/QR gateway, fall back automatically to HTTPS SSE
        const wsProtocol =
          window.location.protocol === "https:" ? "wss:" : "ws:";
        const ws = new WebSocket(
          `${wsProtocol}//${window.location.host}/live?lang=${encodeURIComponent(preferredLang)}`
        );
        wsRef.current = ws;
        transportRef.current = "ws";

        let wsReady = false;
        let fellBackToSse = false;

        const triggerSseFallback = () => {
          if (fellBackToSse || wsReady || connectEpochRef.current !== epoch) {
            return;
          }
          fellBackToSse = true;
          clearTimeout(handshakeTimeout);
          if (wsRef.current === ws) {
            ws.onopen = null;
            ws.onmessage = null;
            ws.onerror = null;
            ws.onclose = null;
            try {
              ws.close();
            } catch {
              // Ignore
            }
            wsRef.current = null;
          }
          void connectViaSse(epoch, preferredLang, greetOnConnect);
        };

        const handshakeTimeout = window.setTimeout(() => {
          triggerSseFallback();
        }, 3500);

        ws.onmessage = (event) => {
          if (connectEpochRef.current !== epoch || fellBackToSse) return;
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === "ready") {
              wsReady = true;
              clearTimeout(handshakeTimeout);
            }
            handleServerEvent(msg, preferredLang, greetOnConnect);
          } catch {
            // Ignore malformed JSON frames
          }
        };

        ws.onerror = () => {
          if (connectEpochRef.current !== epoch || fellBackToSse) return;
          if (!wsReady) {
            triggerSseFallback();
          } else {
            setErrorMessage("Voice connection interrupted. Please try again.");
            setConnectionState("error");
            closeTransportOnly();
            cleanupResources();
          }
        };

        ws.onclose = () => {
          if (connectEpochRef.current !== epoch || fellBackToSse) return;
          if (!wsReady) {
            triggerSseFallback();
          } else if (wsRef.current === ws) {
            wsRef.current = null;
            cleanupResources();
            setConnectionState((prev) => (prev === "error" ? "error" : "idle"));
          }
        };
      } catch (err) {
        if (connectEpochRef.current !== epoch) return;
        const message =
          err instanceof Error
            ? err.message
            : "Could not start audio session.";
        setErrorMessage(message);
        setConnectionState("error");
        closeTransportOnly();
        cleanupResources();
      }
    },
    [
      cleanupResources,
      closeTransportOnly,
      connectViaSse,
      connectionState,
      handleServerEvent,
      sendPayload,
    ]
  );

  const sendTextMessage = useCallback(
    async (text: string, preferredLang: PreferredLanguage = "auto") => {
      const trimmed = text.trim();
      if (!trimmed) return;

      if (isConnectedRef.current) {
        finalizeTurns();
        setTranscript((prev) => [
          ...prev,
          {
            id: `${Date.now()}-user`,
            role: "user",
            text: trimmed,
            final: true,
          },
        ]);
        sendPayload({ type: "text", text: trimmed });
      } else {
        await connect(preferredLang, {
          initialText: trimmed,
          greetOnConnect: false,
        });
      }
    },
    [connect, finalizeTurns, sendPayload]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscript([]);
  }, []);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    connectionState,
    isMuted,
    micAvailable,
    isAssistantSpeaking,
    audioLevel,
    errorMessage,
    transcript,
    connect,
    disconnect,
    toggleMute,
    sendTextMessage,
    clearTranscript,
  };
}
