/**
 * Splits the synthetic sentences into a development part and a held-out part.
 * The split is fixed by SEED. It keeps the ratio in each category, and it keeps
 * similar sentences on the same side. Usage: node evaluation/crisis/split.js
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const SEED = "whisprr-phase-3";
const SIMILAR = 0.5;
const DATA = path.join(__dirname, "data");

const readSource = () => {
  const items = [];
  let section = null;
  for (const line of fs.readFileSync(path.join(DATA, "source.txt"), "utf8").split("\n")) {
    const text = line.trim();
    if (!text || text.startsWith("#")) continue;
    if (text.startsWith("[")) {
      const [category, label, variety] = text.slice(1, -1).split("|").map((s) => s.trim());
      section = { category, label: Number(label), variety, count: 0 };
      continue;
    }
    section.count += 1;
    const { category, label, variety, count } = section;
    items.push({ id: `${category}-${String(count).padStart(2, "0")}`, category, label, variety, text });
  }
  return items;
};

const words = (text) => new Set(text.toLowerCase().match(/[a-z0-9']+/g));
const similarity = (a, b) => {
  const shared = [...a].filter((word) => b.has(word)).length;
  return shared / (a.size + b.size - shared);
};

/** Groups of similar sentences, across all categories. */
const groupSimilar = (items) => {
  const parent = items.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : find(parent[i]));
  const sets = items.map((item) => words(item.text));
  items.forEach((_, i) => {
    for (let j = i + 1; j < items.length; j += 1) {
      if (similarity(sets[i], sets[j]) >= SIMILAR) parent[find(j)] = find(i);
    }
  });
  const groups = new Map();
  items.forEach((item, i) => groups.set(find(i), [...(groups.get(find(i)) || []), item]));
  return [...groups.values()];
};

const hash = (text) => crypto.createHash("sha256").update(`${SEED}:${text}`).digest("hex");

const split = (items) => {
  const target = {};
  items.forEach(({ category }) => (target[category] = (target[category] || 0) + 0.5));
  const taken = {};
  const parts = { dev: [], test: [] };
  const groups = groupSimilar(items).sort(
    (a, b) => b.length - a.length || hash(a[0].id).localeCompare(hash(b[0].id))
  );
  for (const group of groups) {
    const { category } = group[0];
    const side = (taken[category] || 0) < target[category] ? "dev" : "test";
    parts[side].push(...group);
    if (side === "dev") {
      group.forEach((item) => (taken[item.category] = (taken[item.category] || 0) + 1));
    }
  }
  return parts;
};

const items = readSource();
const unique = new Set(items.map((item) => item.text.toLowerCase()));
if (unique.size !== items.length) throw new Error("The source has duplicate sentences");

for (const [name, part] of Object.entries(split(items))) {
  part.sort((a, b) => a.id.localeCompare(b.id));
  fs.writeFileSync(
    path.join(DATA, `${name}.jsonl`),
    part.map((item) => JSON.stringify(item)).join("\n") + "\n"
  );
  const crisis = part.filter((item) => item.label === 1).length;
  console.log(`${name}: ${part.length} sentences, ${crisis} crisis, ${part.length - crisis} other`);
}
