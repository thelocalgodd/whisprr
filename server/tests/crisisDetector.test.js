const fs = require("fs");
const path = require("path");
const { detectCrisis } = require("../src/services/crisisDetector");
const rules = require("../src/services/crisisRules");

// The held-out part is not used here. Tests must not tune the detector on it.
const development = fs
  .readFileSync(path.join(__dirname, "../evaluation/crisis/data/dev.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));

// From the original detector, so they need no development sentence.
const ORIGINAL_RULES = ["end-it-all"];

describe("Crisis detector", () => {
  test("each new rule has at least one development sentence", () => {
    const used = new Set(
      development.filter((s) => s.label === 1).flatMap((s) => detectCrisis(s.text).ruleIds)
    );
    const all = [...rules.EXPLICIT_RULES, ...rules.PERSONAL_RULES, ...rules.INDIRECT_RULES];
    const unsupported = all.map((r) => r.id).filter((id) => !used.has(id));
    expect(unsupported).toEqual(ORIGINAL_RULES);
  });

  test("the development results do not get worse", () => {
    const wrong = development.filter((s) => detectCrisis(s.text).detected !== Boolean(s.label));
    expect(wrong.map((s) => s.id)).toEqual(["indirect-20"]);
  });

  test.each(["suicide", "kill myself", "end it all", "harm myself", "self-harm"])(
    "the original phrase %s is still found",
    (phrase) => {
      expect(detectCrisis(phrase).detected).toBe(true);
      expect(detectCrisis(`I think about this: ${phrase}`).detected).toBe(true);
    }
  );

  test("a denial does not hide a statement in another clause", () => {
    expect(detectCrisis("I don't want to die").detected).toBe(false);
    expect(detectCrisis("I said I don't want to die, but I want to die").detected).toBe(true);
  });

  test("severity rises with the kind and number of statements", () => {
    expect(detectCrisis("I don't care if I die").severity).toBe("medium");
    expect(detectCrisis("I want to die").severity).toBe("high");
    expect(detectCrisis("I want to die, I will kill myself").severity).toBe("critical");
    expect(detectCrisis("Good morning").severity).toBeNull();
  });

  test("odd input is safe and the longest message is fast", () => {
    [undefined, null, "", 42, "!!!"].forEach((input) =>
      expect(detectCrisis(input).detected).toBe(false)
    );
    const start = Date.now();
    detectCrisis("i want to dont wan ".repeat(210));
    expect(Date.now() - start).toBeLessThan(200);
  });
});
