// Turns informal spelling into one plain form before the crisis rules run.

// Short words that the fuzzy step cannot correct safely.
const SPELLINGS = {
  im: "i am",
  ma: "my",
  wan: "want",
  wana: "want to",
  wnt: "want",
  gona: "going to",
  goin: "going",
  hav: "have",
  cnt: "cant",
  cannot: "cant",
  hrt: "hurt",
  liv: "live",
  lif: "life",
  lyf: "life",
  aliv: "alive",
  ded: "dead",
  maself: "myself",
  kms: "kil myself",
  unalive: "kil",
  momie: "mother",
};

// One wrong letter in these words still counts as the word.
const KEYWORDS = ["suicide", "suicidal", "myself", "tablets", "anymore", "tonight"];

/** "dieeee" -> "die" and "kill" -> "kil". The rules get the same treatment. */
const squeeze = (text) => text.replace(/([a-z])\1+/g, "$1");

/** True for one replaced, missing or extra letter. */
const isOneEditAway = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const restA = a.slice(i);
  const restB = b.slice(i);
  return (
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1)
  );
};

const correctWord = (word) => {
  if (Object.hasOwn(SPELLINGS, word)) return SPELLINGS[word];
  if (word.length < 5 || KEYWORDS.includes(word)) return word;
  return KEYWORDS.find((keyword) => isOneEditAway(word, keyword)) || word;
};

/** Returns the clauses of a text. A negation counts only inside its clause. */
const toClauses = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/-/g, " ")
    .replace(/([a-z])1(?=[a-z])/g, "$1i")
    .replace(/\b2(?=\s)/g, "to")
    .split(/[^a-z0-9\s]+|\bbut\b/)
    .map((clause) =>
      squeeze(clause)
        .split(/\s+/)
        .filter(Boolean)
        .map(correctWord)
        .join(" ")
        .replace(/\bmy self\b/g, "myself")
    )
    .filter(Boolean);

module.exports = { toClauses, squeeze };
