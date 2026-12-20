export type FaqEntry = {
  id: string;
  question: string;
  answer: string;
  /** Lowercase words or phrases used to match a user message. */
  keywords: string[];
};

/**
 * General blood donation knowledge that grounds the chatbot's answers.
 * Requirements differ between countries and blood banks, so every answer is
 * general guidance only.
 */
export const FAQ_ENTRIES: FaqEntry[] = [
  {
    id: "eligibility",
    question: "Who can donate blood?",
    answer:
      "In general, a donor is healthy, feels well on the day, is at least 18 years old, and weighs at least 50 kg. Upper age limits and weight rules vary by country and blood bank. People with certain infections, a recent illness, or some long-term conditions or medicines may be asked to wait or may not be able to donate. The blood bank checks eligibility with a short health screening before every donation.",
    keywords: [
      "eligible",
      "eligibility",
      "who can donate",
      "can i donate",
      "age",
      "weight",
      "requirement",
      "requirements",
      "qualify",
    ],
  },
  {
    id: "preparation",
    question: "How should I prepare before donating?",
    answer:
      "Get a good night's sleep, eat a healthy meal, and drink plenty of water before you donate. Avoid fatty food just before donating, and bring a photo ID and a list of your medicines. Wear a top with sleeves that roll up easily.",
    keywords: [
      "prepare",
      "preparation",
      "before donating",
      "before donation",
      "before i donate",
      "eat",
      "drink",
      "water",
      "sleep",
      "bring",
    ],
  },
  {
    id: "process",
    question: "What happens during a blood donation?",
    answer:
      "The visit has four steps: registration, a short health check (pulse, blood pressure, hemoglobin, and questions about your health), the donation itself, and a short rest with a drink and snack. The collection of about one unit of whole blood takes roughly 8 to 10 minutes, and the whole visit usually takes under an hour.",
    keywords: [
      "process",
      "procedure",
      "what happens",
      "how long",
      "how much blood",
      "steps",
      "during donation",
      "does it hurt",
      "pain",
      "needle",
    ],
  },
  {
    id: "aftercare",
    question: "What should I do after donating blood?",
    answer:
      "Rest for 10 to 15 minutes and have a drink and snack. For the next 24 hours drink extra fluids, avoid heavy exercise and heavy lifting, and keep the bandage on for a few hours. If you feel dizzy, sit or lie down with your feet raised. Contact a doctor or the blood bank if you feel unwell, or the arm becomes swollen or painful.",
    keywords: [
      "after donating",
      "after donation",
      "aftercare",
      "after care",
      "dizzy",
      "recover",
      "recovery",
      "side effect",
      "side effects",
      "feel weak",
    ],
  },
  {
    id: "frequency",
    question: "How often can I donate blood?",
    answer:
      "The usual gap between whole blood donations is about three months (12 weeks) for men and four months (16 weeks) for women, although the exact interval depends on the country and blood bank. The body replaces the fluid within a day or two and the red cells within several weeks.",
    keywords: [
      "how often",
      "frequency",
      "gap",
      "again",
      "next donation",
      "every",
      "interval",
      "how many times",
    ],
  },
  {
    id: "blood-groups",
    question: "Which blood groups are compatible?",
    answer:
      "O- red cells can be given to any patient, and AB+ patients can receive red cells from any group. A+ can give to A+ and AB+, A- to A+, A-, AB+ and AB-, B+ to B+ and AB+, B- to B+, B-, AB+ and AB-, AB+ to AB+, AB- to AB+ and AB-, O+ to A+, B+, AB+ and O+, and O- to every group. Doctors always cross-match blood before a transfusion.",
    keywords: [
      "blood group",
      "blood type",
      "compatible",
      "compatibility",
      "universal donor",
      "universal",
      "o negative",
      "ab positive",
      "match",
    ],
  },
];

function normalize(value: string) {
  return ` ${value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

/** Returns the best-matching FAQ entries for a message, or an empty list. */
export function findMatchingFaqs(message: string, limit = 2): FaqEntry[] {
  const text = normalize(message);

  return FAQ_ENTRIES.map((entry) => {
    const score = entry.keywords.reduce((total, keyword) => {
      return text.includes(normalize(keyword)) ? total + 1 : total;
    }, 0);

    return { entry, score };
  })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry);
}
