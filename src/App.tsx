import { useState } from "react";
import { ArrowUpRight, FileText } from "lucide-react";
import { JADE_PROFILE, type UiLanguage } from "./data/jadeProfile";
import { useLiveVoice, type PreferredLanguage } from "./hooks/useLiveVoice";
import { VoiceStudio } from "./components/VoiceStudio";
import { CvModal } from "./components/CvModal";

export default function App() {
  const [uiLang, setUiLang] = useState<UiLanguage>("en");
  const [preferredVoiceLang, setPreferredVoiceLang] =
    useState<PreferredLanguage>("auto");
  const [cvModalOpen, setCvModalOpen] = useState(false);

  const {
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
  } = useLiveVoice();

  const handlePromptClick = (promptText: string) => {
    void sendTextMessage(promptText, preferredVoiceLang);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-[#E5DEC9]">
        <div className="max-w-[1160px] mx-auto px-6 py-5 flex items-center justify-between gap-8">
          <a
            href="#assistant"
            className="font-display text-xl sm:text-2xl font-medium tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1C1917]"
          >
            {JADE_PROFILE.fullName}
          </a>

          <nav
            aria-label={uiLang === "fr" ? "Navigation principale" : "Main navigation"}
            className="hidden md:flex items-center gap-7 text-sm text-[#57534E]"
          >
            <a
              href="#assistant"
              className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {uiLang === "fr" ? "Assistant Vocal" : "Voice Assistant"}
            </a>
            <a
              href="#experience"
              className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {uiLang === "fr" ? "Expérience" : "Experience"}
            </a>
            <a
              href="#education"
              className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {uiLang === "fr" ? "Formation" : "Education"}
            </a>
            <a
              href="#contact"
              className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {uiLang === "fr" ? "Contact" : "Contact"}
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setCvModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#1C1917] text-[#FAF7F2] rounded-lg hover:bg-[#2F2A27] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1917]"
          >
            <FileText className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{uiLang === "fr" ? "Voir le CV" : "View CV"}</span>
          </button>
        </div>
      </header>

      <main>
        {/* Hero Split: Editorial Intro + Live Bilingual Voice Studio */}
        <section
          id="assistant"
          className="max-w-[1160px] mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Column */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-10">
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs sm:text-sm text-[#57534E]">
                    <span>{JADE_PROFILE.headline[uiLang]}</span>
                    <span aria-hidden="true" className="mx-2">·</span>
                    <span>{JADE_PROFILE.location}</span>
                  </p>

                  <div
                    className="inline-flex items-center gap-1 p-1 bg-[#F4EFE6] border border-[#E5DEC9] rounded-lg shrink-0"
                    role="group"
                    aria-label="Interface language"
                  >
                    <button
                      type="button"
                      onClick={() => setUiLang("en")}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        uiLang === "en"
                          ? "bg-[#FAF7F2] text-[#1C1917] shadow-xs"
                          : "text-[#57534E] hover:text-[#1C1917]"
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => setUiLang("fr")}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        uiLang === "fr"
                          ? "bg-[#FAF7F2] text-[#1C1917] shadow-xs"
                          : "text-[#57534E] hover:text-[#1C1917]"
                      }`}
                    >
                      Français
                    </button>
                  </div>
                </div>

                <h1 className="font-display text-[clamp(2.5rem,4.4vw,3.75rem)] leading-[1.06] font-medium tracking-tight text-[#1C1917] text-balance">
                  {uiLang === "fr"
                    ? "Échangez avec l’assistante vocale de Jade."
                    : "Speak directly with Jade’s bilingual assistant."}
                </h1>

                <p className="text-[15px] sm:text-base leading-relaxed text-[#57534E] max-w-[48ch]">
                  {uiLang === "fr"
                    ? "Posez vos questions à voix haute en français ou en anglais. L’assistante répond en temps réel sur le parcours de Jade à l’ESCE, son alternance chez Orange Lease et son expérience commerciale B2B."
                    : "Ask any question aloud in English or French. Jade’s assistant responds in real time with a calm professional voice covering her Master’s at ESCE, her work-study role at Orange Lease, and her B2B sales track record."}
                </p>
              </div>

              {/* Interactive Prompt Starters */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#78716C] pb-1">
                  {uiLang === "fr"
                    ? "Suggestions de questions"
                    : "Suggested conversation starters"}
                </p>
                <div className="border-t border-[#E5DEC9]">
                  {JADE_PROFILE.suggestedPrompts[uiLang].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handlePromptClick(prompt)}
                      className="w-full py-3.5 px-1 border-b border-[#E5DEC9] flex items-center justify-between gap-4 text-left text-sm text-[#1C1917] hover:text-[#57534E] transition-colors group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1917]"
                    >
                      <span>{prompt}</span>
                      <ArrowUpRight
                        className="w-4 h-4 text-[#78716C] group-hover:text-[#1C1917] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        strokeWidth={1.6}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Live Voice Studio */}
            <div className="lg:col-span-6">
              <VoiceStudio
                uiLang={uiLang}
                preferredVoiceLang={preferredVoiceLang}
                onChangePreferredVoiceLang={setPreferredVoiceLang}
                connectionState={connectionState}
                isMuted={isMuted}
                micAvailable={micAvailable}
                isAssistantSpeaking={isAssistantSpeaking}
                audioLevel={audioLevel}
                errorMessage={errorMessage}
                transcript={transcript}
                onStart={() => void connect(preferredVoiceLang)}
                onStop={disconnect}
                onToggleMute={toggleMute}
                onSendText={(text) => void sendTextMessage(text, preferredVoiceLang)}
                onClearTranscript={clearTranscript}
              />
            </div>
          </div>

          {/* 4-Column Snapshot Strip below the Hero Split */}
          <div className="mt-14 pt-8 border-t border-[#E5DEC9] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {JADE_PROFILE.snapshots.map((item) => (
              <div key={item.label.en}>
                <p className="text-xs text-[#78716C]">{item.label[uiLang]}</p>
                <p className="text-sm font-medium text-[#1C1917] mt-1 tabular-nums">
                  {item.value[uiLang]}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Professional Experience Ledger */}
        <section
          id="experience"
          className="border-t border-[#E5DEC9] py-16 lg:py-20"
        >
          <div className="max-w-[1160px] mx-auto px-6">
            <div className="mb-12">
              <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#1C1917]">
                {uiLang === "fr"
                  ? "Expérience professionnelle"
                  : "Professional Experience"}
              </h2>
            </div>

            <div className="divide-y divide-[#E5DEC9] border-t border-b border-[#E5DEC9]">
              {JADE_PROFILE.experience.map((exp) => (
                <article
                  key={`${exp.company}-${exp.period}`}
                  className="py-8 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8"
                >
                  <div className="md:col-span-3">
                    <p className="text-sm font-medium text-[#1C1917] tabular-nums">
                      {exp.period}
                    </p>
                    <p className="text-xs text-[#78716C] mt-1">
                      {exp.location}
                    </p>
                  </div>

                  <div className="md:col-span-9 space-y-3">
                    <div>
                      <h3 className="font-display text-2xl font-medium text-[#1C1917]">
                        {exp.company}
                      </h3>
                      <p className="text-sm text-[#57534E] mt-0.5">
                        <span>{exp.role[uiLang]}</span>
                        <span aria-hidden="true" className="mx-2">·</span>
                        <span>{exp.contract[uiLang]}</span>
                      </p>
                    </div>

                    <ul className="space-y-1.5 text-sm text-[#57534E] leading-relaxed max-w-[68ch]">
                      {exp.highlights[uiLang].map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Education, Languages & Core Capabilities */}
        <section
          id="education"
          className="border-t border-[#E5DEC9] bg-[#F4EFE6]/60 py-16 lg:py-20"
        >
          <div className="max-w-[1160px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Education & Certifications */}
            <div className="lg:col-span-7 space-y-8">
              <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#1C1917]">
                {uiLang === "fr" ? "Formation & Certifications" : "Education & Certifications"}
              </h2>

              <div className="divide-y divide-[#E5DEC9] border-t border-b border-[#E5DEC9]">
                {JADE_PROFILE.education.map((edu) => (
                  <div key={`${edu.degree.en}-${edu.period}`} className="py-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-display text-2xl font-medium text-[#1C1917]">
                        {edu.degree[uiLang]}
                      </h3>
                      <span className="text-xs font-medium text-[#78716C] tabular-nums">
                        {edu.period}
                      </span>
                    </div>
                    <p className="text-sm text-[#57534E] mt-1">
                      <span>{edu.institution}</span>
                      <span aria-hidden="true" className="mx-2">·</span>
                      <span>{edu.location}</span>
                    </p>
                    {edu.detail && (
                      <p className="text-sm text-[#78716C] mt-1.5">
                        {edu.detail[uiLang]}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-xs font-medium text-[#78716C] mb-3">
                  {uiLang === "fr"
                    ? "Certifications & Permis"
                    : "Certifications & Licenses"}
                </h3>
                <ul className="space-y-2 text-sm text-[#1C1917]">
                  {JADE_PROFILE.certifications.map((cert) => (
                    <li key={cert.en}>{cert[uiLang]}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Languages & Skills */}
            <div className="lg:col-span-5 space-y-10">
              <div>
                <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#1C1917] mb-6">
                  {uiLang === "fr" ? "Langues" : "Languages"}
                </h2>
                <div className="divide-y divide-[#E5DEC9] border-t border-b border-[#E5DEC9]">
                  {JADE_PROFILE.languages.map((lang) => (
                    <div
                      key={lang.name.en}
                      className="py-3.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <span className="font-medium text-[#1C1917]">
                        {lang.name[uiLang]}
                      </span>
                      <span className="text-[#57534E]">
                        {lang.level[uiLang]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#1C1917] mb-6">
                  {uiLang === "fr" ? "Compétences clés" : "Core Capabilities"}
                </h2>
                <div className="divide-y divide-[#E5DEC9] border-t border-b border-[#E5DEC9]">
                  {JADE_PROFILE.skills.map((skill) => (
                    <div
                      key={skill.en}
                      className="py-3.5 text-sm text-[#1C1917]"
                    >
                      {skill[uiLang]}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Editorial Contact Footer */}
      <footer id="contact" className="border-t border-[#E5DEC9] py-14">
        <div className="max-w-[1160px] mx-auto px-6 flex flex-col md:flex-row md:items-end justify-between gap-8">
          <div className="space-y-2">
            <p className="font-display text-2xl font-medium text-[#1C1917]">
              {JADE_PROFILE.fullName}
            </p>
            <p className="text-sm text-[#57534E]">
              {JADE_PROFILE.headline[uiLang]} · {JADE_PROFILE.location}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-[#1C1917]">
            <a
              href={`mailto:${JADE_PROFILE.email}`}
              className="hover:underline underline-offset-4"
            >
              {JADE_PROFILE.email}
            </a>
            <a
              href={`tel:${JADE_PROFILE.phone.replace(/\s+/g, "")}`}
              className="tabular-nums hover:underline underline-offset-4"
            >
              {JADE_PROFILE.phone}
            </a>
            <a
              href={JADE_PROFILE.linkedinUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:underline underline-offset-4"
            >
              LinkedIn
            </a>
            <button
              type="button"
              onClick={() => setCvModalOpen(true)}
              className="underline underline-offset-4 text-[#57534E] hover:text-[#1C1917] transition-colors"
            >
              {uiLang === "fr" ? "Ouvrir le CV (PDF)" : "Open Original CV (PDF)"}
            </button>
          </div>
        </div>
      </footer>

      <CvModal
        isOpen={cvModalOpen}
        onClose={() => setCvModalOpen(false)}
        pdfPath={JADE_PROFILE.cvPdfPath}
        uiLang={uiLang}
      />
    </div>
  );
}
