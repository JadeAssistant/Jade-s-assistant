export type UiLanguage = "en" | "fr";

export interface ExperienceItem {
  period: string;
  role: { en: string; fr: string };
  company: string;
  contract: { en: string; fr: string };
  location: string;
  highlights: { en: string[]; fr: string[] };
}

export interface EducationItem {
  period: string;
  degree: { en: string; fr: string };
  institution: string;
  location: string;
  detail?: { en: string; fr: string };
}

export const JADE_PROFILE = {
  fullName: "Jade Martin--Netteland",
  headline: {
    en: "Bilingual Business Engineering",
    fr: "Ingénierie d’Affaires Bilingue",
  },
  location: "Cormeilles-en-Parisis · Paris La Défense",
  phone: "+33 7 81 89 09 03",
  email: "jademn@outlook.fr",
  linkedinUrl: "https://www.linkedin.com/in/jademartinnetteland",
  linkedinLabel: "linkedin.com/in/jademartinnetteland",
  cvPdfPath: "/assets/aistudio/Franc_ais_e842eb4d.pdf",

  snapshots: [
    {
      label: { en: "Current Role", fr: "Poste actuel" },
      value: { en: "Orange Lease · Alternance", fr: "Orange Lease · Alternance" },
    },
    {
      label: { en: "Education", fr: "Formation" },
      value: { en: "ESCE Master · 2025–2027", fr: "ESCE Master · 2025–2027" },
    },
    {
      label: { en: "Languages", fr: "Langues" },
      value: { en: "French & English Native", fr: "Français & Anglais Bilingue" },
    },
    {
      label: { en: "Focus", fr: "Spécialité" },
      value: { en: "B2B Sales & Contract Lifecycle", fr: "Vente B2B & Cycle Contractuel" },
    },
  ],

  suggestedPrompts: {
    en: [
      "Tell me about Jade’s role at Orange Lease.",
      "What did she accomplish at Heura Foods?",
      "Summarize her international business education.",
      "Parlons en français de ses compétences B2B.",
    ],
    fr: [
      "Présente le poste de Jade chez Orange Lease.",
      "Quelles étaient ses missions chez Heura Foods ?",
      "Résume son parcours académique à l’ESCE.",
      "Let’s switch to English and discuss her sales skills.",
    ],
  },

  experience: [
    {
      period: "2025 – 2027",
      role: {
        en: "Commercial Account Manager",
        fr: "Gestionnaire Commerciale",
      },
      company: "Orange Lease",
      contract: {
        en: "Work-Study (Alternance)",
        fr: "Alternance",
      },
      location: "La Défense, France",
      highlights: {
        en: [
          "Promote Orange Lease B2B financing solutions and prepare leasing quotations and contracts.",
          "Manage the full contract lifecycle: signature follow-up, amendments, extensions, and equipment substitutions.",
          "Support Orange sales teams with new contracts, renewals, equipment additions, and expiration follow-ups.",
        ],
        fr: [
          "Promotion des solutions de financement B2B Orange Lease et élaboration des devis et contrats de location.",
          "Gestion complète du cycle de vie contractuel : suivi des signatures, avenants, prolongations et substitutions d’équipements.",
          "Appui aux équipes commerciales Orange pour les nouveaux contrats, renouvellements et ajouts de matériel.",
        ],
      },
    },
    {
      period: "Jan. – Jul. 2025",
      role: {
        en: "Sales Representative (SDR)",
        fr: "Sales Representative (SDR)",
      },
      company: "Heura Foods",
      contract: {
        en: "Internship",
        fr: "Stage",
      },
      location: "Paris, France",
      highlights: {
        en: [
          "Supported Key Account Managers with reporting, customer follow-up, and promotional campaigns.",
          "Prospected and negotiated with B2B clients, conducted business meetings, and managed pricing and product listings.",
          "Analyzed sales performance, conducted market research, and organized trade shows, tastings, and trade marketing activations.",
        ],
        fr: [
          "Appui aux Key Account Managers sur le reporting, le suivi client et les opérations promotionnelles.",
          "Prospection et négociation auprès de clients B2B, conduite de rendez-vous commerciaux et gestion des bases tarifaires.",
          "Analyse des performances commerciales, veille concurrentielle et organisation de salons, dégustations et activations.",
        ],
      },
    },
    {
      period: "Jan. 2024 – Jan. 2025",
      role: {
        en: "Event Hostess",
        fr: "Hôtesse d’Accueil Événementiel",
      },
      company: "Marianne, Elevate Staffing",
      contract: {
        en: "Part-Time Assignments",
        fr: "Missions ponctuelles",
      },
      location: "Paris, France",
      highlights: {
        en: [
          "Event hostess at the Pullman Eiffel Tour Hotel for Toyota during the Paris 2024 Olympic Games.",
          "Reception, guest flow management, and VIP hospitality logistics across diverse corporate events.",
        ],
        fr: [
          "Hôtesse d’accueil au Pullman Tour Eiffel pour Toyota durant les Jeux Olympiques de Paris 2024.",
          "Accueil, gestion des flux, logistique et coordination de l’expérience invité sur des événements corporate.",
        ],
      },
    },
    {
      period: "May – Jul. 2023",
      role: {
        en: "Marketing & Sales Intern",
        fr: "Stagiaire Marketing & Vente",
      },
      company: "Chenge",
      contract: {
        en: "Internship · Luxury Second-Hand",
        fr: "Stage · Luxe Seconde Main",
      },
      location: "Paris, France",
      highlights: {
        en: [
          "Contributed to B2C sales, e-commerce operations, trade shows, client prospecting, and negotiation.",
        ],
        fr: [
          "Participation aux activités B2C, e-commerce, salons professionnels, prospection et négociation commerciale.",
        ],
      },
    },
  ] as ExperienceItem[],

  education: [
    {
      period: "2025 – 2027",
      degree: {
        en: "Master in Business Engineering",
        fr: "Master en Ingénierie d’Affaires",
      },
      institution: "ESCE International Business School",
      location: "Paris – La Défense, France",
    },
    {
      period: "2022 – 2025",
      degree: {
        en: "Bachelor in International Business",
        fr: "Bachelor en Commerce International",
      },
      institution: "ESCE International Business School",
      location: "Paris – La Défense, France",
      detail: {
        en: "2nd-year exchange semester at EU Business School, Barcelona, Spain",
        fr: "Semestre d’échange en 2e année à EU Business School, Barcelone, Espagne",
      },
    },
  ] as EducationItem[],

  certifications: [
    { en: "Cambridge Certificate in Advanced English (CAE)", fr: "Certification Cambridge en Anglais Avancé (CAE)" },
    { en: "HubSpot Certification · 2026", fr: "Certification HubSpot · 2026" },
    { en: "Driver’s License (Permis B)", fr: "Permis de conduire B" },
  ],

  languages: [
    { name: { en: "French", fr: "Français" }, level: { en: "Native", fr: "Langue maternelle" } },
    { name: { en: "English", fr: "Anglais" }, level: { en: "Native / Bilingual", fr: "Bilingue" } },
    { name: { en: "Spanish", fr: "Espagnol" }, level: { en: "B2 Level", fr: "Niveau B2" } },
    { name: { en: "Italian", fr: "Italien" }, level: { en: "Beginner", fr: "Débutant" } },
  ],

  skills: [
    { en: "B2B Sales & Business Development", fr: "Vente B2B & Développement Commercial" },
    { en: "Commercial Negotiation", fr: "Négociation Commerciale" },
    { en: "Customer Relationship Management", fr: "Gestion de la Relation Client (CRM)" },
    { en: "Sales Support & Offer Development", fr: "Support Commercial & Montage d’Offres" },
  ],
};
