import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff, Send, Volume2 } from "lucide-react";
import type {
  PreferredLanguage,
  TranscriptEntry,
  VoiceConnectionState,
} from "../hooks/useLiveVoice";
import type { UiLanguage } from "../data/jadeProfile";

interface VoiceStudioProps {
  uiLang: UiLanguage;
  preferredVoiceLang: PreferredLanguage;
  onChangePreferredVoiceLang: (lang: PreferredLanguage) => void;
  connectionState: VoiceConnectionState;
  isMuted: boolean;
  micAvailable: boolean;
  isAssistantSpeaking: boolean;
  audioLevel: number;
  errorMessage: string | null;
  transcript: TranscriptEntry[];
  onStart: () => void;
  onStop: () => void;
  onToggleMute: () => void;
  onSendText: (text: string) => void;
  onClearTranscript: () => void;
}

export const VoiceStudio: React.FC<VoiceStudioProps> = ({
  uiLang,
  preferredVoiceLang,
  onChangePreferredVoiceLang,
  connectionState,
  isMuted,
  micAvailable,
  isAssistantSpeaking,
  audioLevel,
  errorMessage,
  transcript,
  onStart,
  onStop,
  onToggleMute,
  onSendText,
  onClearTranscript,
}) => {
  const [textInput, setTextInput] = useState("");
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [transcript]);

  const isConnected = connectionState === "connected";
  const isConnecting = connectionState === "connecting";

  const statusText = (() => {
    if (connectionState === "error") {
      return uiLang === "fr" ? "Connexion interrompue" : "Connection error";
    }
    if (isConnecting) {
      return uiLang === "fr" ? "Connexion en cours…" : "Connecting…";
    }
    if (isConnected) {
      if (isAssistantSpeaking) {
        return uiLang === "fr" ? "Assistante en train de parler" : "Assistant speaking";
      }
      if (!micAvailable) {
        return uiLang === "fr"
          ? "Connecté · Mode texte & écoute"
          : "Connected · Text & audio playback";
      }
      if (isMuted) {
        return uiLang === "fr" ? "Microphone coupé" : "Microphone muted";
      }
      return uiLang === "fr"
        ? "À l’écoute — Parlez en français ou en anglais"
        : "Listening — Speak in English or French";
    }
    return uiLang === "fr"
      ? "Prête pour un échange vocal"
      : "Ready for voice conversation";
  })();

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    onSendText(textInput);
    setTextInput("");
  };

  // Scale factors driven strictly by real Web Audio analyser amplitude
  const outerScale = 1 + audioLevel * 0.22;
  const middleScale = 1 + audioLevel * 0.14;
  const innerScale = 1 + audioLevel * 0.07;

  return (
    <section
      aria-label={uiLang === "fr" ? "Studio vocal" : "Voice studio"}
      className="bg-[#F4EFE6] border border-[#E5DEC9] rounded-2xl p-6 sm:p-8 flex flex-col justify-between h-full min-h-[520px]"
    >
      {/* Top Studio Bar: explicit state text + voice language selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E5DEC9]">
        <div className="min-w-0">
          <p className="text-xs text-[#78716C] tracking-normal">
            {uiLang === "fr"
              ? "Voix professionnelle · Bilingue EN / FR"
              : "Professional Female Voice · Bilingual EN / FR"}
          </p>
          <p className="text-sm font-medium text-[#1C1917] mt-0.5 truncate">
            {statusText}
          </p>
        </div>

        <div
          className="flex items-center gap-1 p-1 bg-[#FAF7F2] border border-[#E5DEC9] rounded-lg shrink-0"
          role="group"
          aria-label={
            uiLang === "fr"
              ? "Langue d’accueil vocale"
              : "Voice greeting language"
          }
        >
          {(
            [
              { id: "auto", label: "Auto" },
              { id: "en", label: "EN" },
              { id: "fr", label: "FR" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isConnected || isConnecting}
              onClick={() => onChangePreferredVoiceLang(item.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1917] ${
                preferredVoiceLang === item.id
                  ? "bg-[#1C1917] text-[#FAF7F2]"
                  : "text-[#57534E] hover:text-[#1C1917]"
              } disabled:opacity-60 disabled:cursor-not-allowed`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Acoustic Centerpiece & Controls */}
      <div className="py-7 flex flex-col items-center justify-center text-center">
        <div className="relative w-36 h-36 flex items-center justify-center mb-6">
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border border-[#1C1917]/15 transition-transform duration-150"
            style={{ transform: `scale(${outerScale})` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-3 rounded-full border border-[#1C1917]/25 transition-transform duration-150"
            style={{ transform: `scale(${middleScale})` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-6 rounded-full border border-[#1C1917]/40 bg-[#FAF7F2] transition-transform duration-150"
            style={{ transform: `scale(${innerScale})` }}
          />
          <button
            type="button"
            onClick={isConnected || isConnecting ? onStop : onStart}
            aria-label={
              isConnected || isConnecting
                ? uiLang === "fr"
                  ? "Terminer la conversation vocale"
                  : "End voice conversation"
                : uiLang === "fr"
                  ? "Démarrer la conversation vocale"
                  : "Start voice conversation"
            }
            className={`relative z-10 w-16 h-16 rounded-full flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1C1917] ${
              isConnected
                ? "bg-[#1C1917] text-[#FAF7F2] hover:bg-[#2F2A27]"
                : "bg-[#1C1917] text-[#FAF7F2] hover:bg-[#2F2A27]"
            }`}
          >
            {isConnected ? (
              isAssistantSpeaking ? (
                <Volume2 className="w-6 h-6" strokeWidth={1.6} />
              ) : (
                <Mic className="w-6 h-6" strokeWidth={1.6} />
              )
            ) : (
              <Mic className="w-6 h-6" strokeWidth={1.6} />
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {!isConnected && !isConnecting ? (
            <button
              type="button"
              onClick={onStart}
              className="px-6 py-2.5 text-sm font-medium bg-[#1C1917] text-[#FAF7F2] rounded-lg hover:bg-[#2F2A27] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1917]"
            >
              {uiLang === "fr"
                ? "Démarrer la conversation"
                : "Start Voice Conversation"}
            </button>
          ) : (
            <>
              {isConnected && micAvailable && (
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#FAF7F2] text-[#1C1917] border border-[#D8CEB8] rounded-lg hover:bg-[#EDE6D8] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1917]"
                >
                  {isMuted ? (
                    <>
                      <MicOff className="w-4 h-4" strokeWidth={1.75} />
                      <span>{uiLang === "fr" ? "Réactiver micro" : "Unmute"}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" strokeWidth={1.75} />
                      <span>{uiLang === "fr" ? "Couper micro" : "Mute"}</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#1C1917] text-[#FAF7F2] rounded-lg hover:bg-[#2F2A27] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1917]"
              >
                <PhoneOff className="w-4 h-4" strokeWidth={1.75} />
                <span>
                  {isConnecting
                    ? uiLang === "fr"
                      ? "Annuler"
                      : "Cancel"
                    : uiLang === "fr"
                      ? "Terminer"
                      : "End Session"}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Error Message Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-4 px-4 py-3 text-xs text-[#7F1D1D] bg-[#FAF7F2] border border-[#D6B4B4] rounded-lg"
        >
          {errorMessage}
        </div>
      )}

      {/* Live Bilingual Transcript & Text Input */}
      <div className="border-t border-[#E5DEC9] pt-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#57534E]">
            {uiLang === "fr" ? "Transcription en direct" : "Live Transcript"}
          </span>
          {transcript.length > 0 && (
            <button
              type="button"
              onClick={onClearTranscript}
              className="text-xs text-[#78716C] hover:text-[#1C1917] transition-colors"
            >
              {uiLang === "fr" ? "Effacer" : "Clear"}
            </button>
          )}
        </div>

        <div className="h-36 overflow-y-auto pr-1 space-y-2.5 text-sm">
          {transcript.length === 0 ? (
            <p className="text-xs text-[#78716C] leading-relaxed py-2">
              {uiLang === "fr"
                ? "Démarrez la conversation vocale ou posez une question ci-dessous. L’assistante répond à voix haute en français ou en anglais."
                : "Start the voice session above or type a question below. Jade’s assistant responds aloud in English or French."}
            </p>
          ) : (
            transcript.map((entry) => (
              <div key={entry.id} className="leading-relaxed">
                <span className="text-xs font-medium text-[#78716C] mr-2">
                  {entry.role === "user"
                    ? uiLang === "fr"
                      ? "Vous :"
                      : "You:"
                    : uiLang === "fr"
                      ? "Assistante :"
                      : "Assistant:"}
                </span>
                <span className="text-[#1C1917]">{entry.text}</span>
              </div>
            ))
          )}
          <div ref={transcriptEndRef} />
        </div>

        <form onSubmit={handleSubmitText} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={
              uiLang === "fr"
                ? "Poser une question par écrit (EN / FR)…"
                : "Type a question in English or French…"
            }
            aria-label={
              uiLang === "fr"
                ? "Poser une question par écrit"
                : "Type a question"
            }
            className="flex-1 min-w-0 px-3.5 py-2 text-sm bg-[#FAF7F2] text-[#1C1917] placeholder:text-[#78716C] border border-[#E5DEC9] rounded-lg focus:outline-none focus:border-[#1C1917]"
          />
          <button
            type="submit"
            disabled={!textInput.trim()}
            aria-label={uiLang === "fr" ? "Envoyer" : "Send"}
            className="px-3.5 py-2 bg-[#1C1917] text-[#FAF7F2] rounded-lg hover:bg-[#2F2A27] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1917]"
          >
            <Send className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </form>
      </div>
    </section>
  );
};
