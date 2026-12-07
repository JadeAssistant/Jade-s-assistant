import React, { useEffect } from "react";
import { Download, X } from "lucide-react";
import type { UiLanguage } from "../data/jadeProfile";

interface CvModalProps {
  isOpen: boolean;
  onClose: () => void;
  pdfPath: string;
  uiLang: UiLanguage;
}

export const CvModal: React.FC<CvModalProps> = ({
  isOpen,
  onClose,
  pdfPath,
  uiLang,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/60 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={
        uiLang === "fr"
          ? "Curriculum Vitae de Jade Martin--Netteland"
          : "Jade Martin--Netteland Curriculum Vitae"
      }
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[85vh] bg-[#FAF7F2] border border-[#E5DEC9] rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#E5DEC9]">
          <div>
            <h2 className="font-display text-xl font-medium text-[#1C1917]">
              Jade Martin--Netteland — Curriculum Vitae
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href={pdfPath}
              download="Jade_Martin_Netteland_CV.pdf"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium bg-[#1C1917] text-[#FAF7F2] rounded-lg hover:bg-[#2F2A27] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{uiLang === "fr" ? "Télécharger PDF" : "Download PDF"}</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label={uiLang === "fr" ? "Fermer" : "Close"}
              className="p-2 text-[#57534E] hover:text-[#1C1917] rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1917]"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-[#F4EFE6]">
          <iframe
            src={pdfPath}
            title="Jade Martin--Netteland CV"
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );
};
