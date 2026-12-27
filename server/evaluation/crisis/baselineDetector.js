// Frozen copy of the original five-phrase detector, for the evaluation only.
const CRISIS_PHRASES = [
  "suicide",
  "kill myself",
  "end it all",
  "harm myself",
  "self-harm",
];

const severityFor = (matchCount) => {
  if (matchCount >= 3) return "critical";
  if (matchCount === 2) return "high";
  return "medium";
};

const detectCrisis = (text) => {
  const lowerText = String(text || "").toLowerCase();
  const phrases = CRISIS_PHRASES.filter((phrase) => lowerText.includes(phrase));

  return phrases.length > 0
    ? { detected: true, phrases, severity: severityFor(phrases.length) }
    : { detected: false, phrases: [], severity: null };
};

module.exports = { detectCrisis, CRISIS_PHRASES };
