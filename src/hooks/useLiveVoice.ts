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

  const wsRef = useRef<WebSocket | null>(null);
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
    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      if (
        ws.readyState === WebSocket.OPEN ||
        ws.readyState === WebSocket.CONNECTING
      ) {
        ws.close();
      }
    }
    cleanupResources();
    setConnectionState("idle");
    setIsMuted(false);
  }, [cleanupResources]);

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

      setErrorMessage(null);
      setConnectionState("connecting");
      pendingTextRef.current = options?.initialText ?? null;

      try {
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        outputAudioCtxRef.current = outputCtx;
        const outputAnalyser = outputCtx.createAnalyser();
        outputAnalyser.fftSize = 128;
        outputAnalyser.connect(outputCtx.destination);
        outputAnalyserRef.current = outputAnalyser;

        let stream: MediaStream | null = null;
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

        if (stream) {
          mediaStreamRef.current = stream;
          const inputCtx = new AudioContext({ sampleRate: 16000 });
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
            if (
              !isConnectedRef.current ||
              isMutedRef.current ||
              !wsRef.current ||
              wsRef.current.readyState !== WebSocket.OPEN
            ) {
              return;
            }
            const channelData = event.inputBuffer.getChannelData(0);
            const resampled = downsampleBuffer(
              channelData,
              inputCtx.sampleRate,
              16000
            );
            const base64 = float32ToPcm16Base64(resampled);
            wsRef.current.send(JSON.stringify({ type: "audio", data: base64 }));
          };
        }

        const wsProtocol =
          window.location.protocol === "https:" ? "wss:" : "ws:";
        const ws = new WebSocket(
          `${wsProtocol}//${window.location.host}/live?lang=${encodeURIComponent(preferredLang)}`
        );
        wsRef.current = ws;

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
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
                ws.send(JSON.stringify({ type: "text", text: textToSend }));
              } else if (options?.greetOnConnect !== false) {
                ws.send(
                  JSON.stringify({ type: "greet", lang: preferredLang })
                );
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
              setErrorMessage(
                msg.message || "Unable to maintain voice connection."
              );
              setConnectionState("error");
              cleanupResources();
            } else if (msg.type === "closed") {
              cleanupResources();
              setConnectionState((prev) => (prev === "error" ? "error" : "idle"));
            }
          } catch {
            // Ignore malformed JSON frames
          }
        };

        ws.onerror = () => {
          setErrorMessage("WebSocket connection error. Please try again.");
          setConnectionState("error");
          cleanupResources();
        };

        ws.onclose = () => {
          if (wsRef.current === ws) {
            wsRef.current = null;
            cleanupResources();
            setConnectionState((prev) => (prev === "error" ? "error" : "idle"));
          }
        };
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Could not start audio session.";
        setErrorMessage(message);
        setConnectionState("error");
        cleanupResources();
      }
    },
    [
      appendTranscriptChunk,
      cleanupResources,
      connectionState,
      finalizeTurns,
      playAudioChunk,
      startMeterLoop,
      stopAllPlayback,
    ]
  );

  const sendTextMessage = useCallback(
    async (text: string, preferredLang: PreferredLanguage = "auto") => {
      const trimmed = text.trim();
      if (!trimmed) return;

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && isConnectedRef.current) {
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
        wsRef.current.send(JSON.stringify({ type: "text", text: trimmed }));
      } else {
        await connect(preferredLang, {
          initialText: trimmed,
          greetOnConnect: false,
        });
      }
    },
    [connect, finalizeTurns]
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
