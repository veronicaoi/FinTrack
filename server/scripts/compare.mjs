import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pipeline } from "@huggingface/transformers";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CATEGORY_KEYWORDS = {
    publix: "Groceries", kroger: "Groceries", "whole foods": "Groceries",
    walmart: "Groceries", aldi: "Groceries", "trader joe": "Groceries",
    starbucks: "Dining", dunkin: "Dining", chipotle: "Dining",
    mcdonald: "Dining", "chick-fil-a": "Dining", panera: "Dining",
    shell: "Transportation", chevron: "Transportation", exxon: "Transportation",
    uber: "Transportation", lyft: "Transportation",
    netflix: "Subscriptions", spotify: "Subscriptions", hulu: "Subscriptions",
    "amazon prime": "Subscriptions",
    "duke energy": "Utilities", comcast: "Utilities", "at&t": "Utilities",
};
const CATEGORIES = [...new Set(Object.values(CATEGORY_KEYWORDS))];

function keywordCategorize(name) {
    const n = name.toLowerCase();
    for (const [k, c] of Object.entries(CATEGORY_KEYWORDS)) {
        if (n.includes(k)) return c;
    }
    return "Uncategorized";
}

console.log("Loading model (first run downloads it, may take a minute)...");
const classifier = await pipeline(
    "zero-shot-classification",
    "Xenova/nli-deberta-v3-xsmall"
);

async function modelCategorize(text) {
    const out = await classifier(text, CATEGORIES);
    return out.labels[0];
}

const rows = fs
    .readFileSync(path.join(__dirname, "test-set.csv"), "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((l) => {
        const i = l.lastIndexOf(",");
        return { description: l.slice(0, i), truth: l.slice(i + 1).trim() };
    });

let kwOk = 0, mlOk = 0, agree = 0, comboOk = 0, n = 0;
const disagreements = [];

for (const r of rows) {
    const kw = keywordCategorize(r.description);
    const ml = await modelCategorize(r.description);
    n++;
    if (kw === r.truth) kwOk++;
    if (ml === r.truth) mlOk++;
    if (kw === ml) agree++;
    const combo = kw !== "Uncategorized" ? kw : ml;
    if (combo === r.truth) comboOk++;
    if (kw !== ml) disagreements.push({ ...r, kw, ml });
}

const pct = (x) => ((x / n) * 100).toFixed(1) + "%";
console.log(`\nSamples: ${n}`);
console.log(`Keyword accuracy:   ${pct(kwOk)}`);
console.log(`Model accuracy:     ${pct(mlOk)}`);
console.log(`Combined accuracy:  ${pct(comboOk)}`);
console.log(`Agreement rate:     ${pct(agree)}\n`);
console.log("Disagreements:");
console.table(disagreements);