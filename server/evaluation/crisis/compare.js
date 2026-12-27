/**
 * Compares the saved results of both detectors on the same sentences.
 * Uses the exact McNemar test (two-sided). Usage: node evaluation/crisis/compare.js
 */
const fs = require("fs");
const path = require("path");

const RESULTS = path.join(__dirname, "results");
const load = (name) => JSON.parse(fs.readFileSync(path.join(RESULTS, name), "utf8"));

const choose = (n, k) => {
  let result = 1;
  for (let i = 1; i <= k; i += 1) result = (result * (n - k + i)) / i;
  return result;
};

const mcnemar = (a, b) => {
  const n = a + b;
  let tail = 0;
  for (let k = 0; k <= Math.min(a, b); k += 1) tail += choose(n, k) / 2 ** n;
  return Number(Math.min(1, 2 * tail).toPrecision(3));
};

const baseline = load("baseline-test.json");
const current = load("current-test.json");

const compare = (label) => {
  const inLabel = (id) => baseline.categories[id.replace(/-\d+$/, "")].label === label;
  const before = new Set(baseline.wrongIds.filter(inLabel));
  const after = new Set(current.wrongIds.filter(inLabel));
  const corrected = [...before].filter((id) => !after.has(id));
  const newErrors = [...after].filter((id) => !before.has(id));
  return {
    corrected: corrected.length,
    newErrors: newErrors.length,
    newErrorIds: newErrors,
    exactP: mcnemar(corrected.length, newErrors.length),
  };
};

const report = { part: "test", crisis: compare(1), other: compare(0) };
fs.writeFileSync(path.join(RESULTS, "comparison-test.json"), JSON.stringify(report, null, 2) + "\n");
console.log(report);
