const { toClauses } = require("./crisisText");
const {
  EXPLICIT_RULES,
  PERSONAL_RULES,
  INDIRECT_RULES,
  FIRST_PERSON,
  TOPIC,
  DENIAL_BEFORE,
} = require("./crisisRules");

// This is a word filter, not a clinical tool. It misses many crisis messages.
// server/evaluation/README.md has the measured error rates.

const SHORT_TEXT_WORDS = 4;

const isDenied = (clause, match) =>
  DENIAL_BEFORE.test(clause.slice(0, match.index).trim());

const findMatches = (clauses, rules, { allowDenial = false } = {}) =>
  rules.flatMap(({ id, pattern }) =>
    clauses.flatMap((clause) =>
      [...clause.matchAll(pattern)]
        .filter((match) => allowDenial || !isDenied(clause, match))
        .map((match) => ({ id, text: match[0] }))
    )
  );

const severityFor = (explicit) => {
  const kinds = new Set(explicit.map((match) => match.id)).size;
  if (kinds >= 2) return "critical";
  return kinds === 1 ? "high" : "medium";
};

const detectCrisis = (text) => {
  const clauses = toClauses(text);
  const whole = clauses.join(" ");
  const isShort = whole.split(" ").length <= SHORT_TEXT_WORDS;
  const isPersonal =
    (isShort || FIRST_PERSON.test(whole)) && !TOPIC.test(whole);

  const explicit = [
    ...findMatches(clauses, EXPLICIT_RULES),
    ...(isPersonal ? findMatches(clauses, PERSONAL_RULES) : []),
  ];
  const indirect = findMatches(clauses, INDIRECT_RULES, { allowDenial: true });
  const matches = [...explicit, ...indirect];

  return {
    detected: matches.length > 0,
    phrases: [...new Set(matches.map((match) => match.text))],
    ruleIds: [...new Set(matches.map((match) => match.id))],
    severity: matches.length > 0 ? severityFor(explicit) : null,
  };
};

module.exports = { detectCrisis };
