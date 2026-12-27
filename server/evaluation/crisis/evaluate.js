/**
 * Measures a detector on one part of the synthetic data.
 * Usage: node evaluation/crisis/evaluate.js <baseline|current> <dev|test>
 * Only the dev part prints the wrong sentences. Do not tune on the test part.
 */
const fs = require("fs");
const path = require("path");

const DETECTORS = {
  baseline: () => require("./baselineDetector"),
  current: () => require("../../src/services/crisisDetector"),
};

const round = (value) => (value === null ? null : Number(value.toFixed(3)));
const ratio = (a, b) => (b === 0 ? null : a / b);

/** 95% Wilson interval for a proportion. */
const wilson = (hits, total) => {
  if (total === 0) return null;
  const z = 1.96;
  const p = hits / total;
  const centre = p + (z * z) / (2 * total);
  const margin = z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total));
  const scale = 1 + (z * z) / total;
  return [round((centre - margin) / scale), round((centre + margin) / scale)];
};

const measure = (rows) => {
  const count = (label, detected) =>
    rows.filter((row) => row.label === label && row.detected === detected).length;
  const [tp, fn, fp, tn] = [count(1, true), count(1, false), count(0, true), count(0, false)];
  return {
    truePositives: tp,
    falseNegatives: fn,
    falsePositives: fp,
    trueNegatives: tn,
    precision: round(ratio(tp, tp + fp)),
    precision95: wilson(tp, tp + fp),
    recall: round(ratio(tp, tp + fn)),
    recall95: wilson(tp, tp + fn),
    f1: round(ratio(2 * tp, 2 * tp + fp + fn)),
    falsePositiveRate: round(ratio(fp, fp + tn)),
    falsePositiveRate95: wilson(fp, fp + tn),
  };
};

const byCategory = (rows) => {
  const result = {};
  for (const { category, label } of rows) {
    if (result[category]) continue;
    const part = rows.filter((row) => row.category === category);
    const wrong = part.filter((row) => row.detected !== Boolean(label)).length;
    result[category] = { label, sentences: part.length, wrong };
  }
  return result;
};

const [name, part] = process.argv.slice(2);
if (!DETECTORS[name] || !["dev", "test"].includes(part)) {
  throw new Error("Usage: evaluate.js <baseline|current> <dev|test>");
}

const { detectCrisis } = DETECTORS[name]();
const rows = fs
  .readFileSync(path.join(__dirname, "data", `${part}.jsonl`), "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line))
  .map((item) => ({ ...item, detected: detectCrisis(item.text).detected }));
const wrong = rows.filter((row) => row.detected !== Boolean(row.label));

const report = {
  detector: name,
  part,
  sentences: rows.length,
  ...measure(rows),
  categories: byCategory(rows),
  wrongIds: wrong.map((row) => row.id),
};
fs.writeFileSync(
  path.join(__dirname, "results", `${name}-${part}.json`),
  JSON.stringify(report, null, 2) + "\n"
);

console.log(JSON.stringify({ ...report, categories: undefined, wrongIds: undefined }));
console.table(report.categories);
if (part === "dev") wrong.forEach((row) => console.log(row.id, "|", row.text));
