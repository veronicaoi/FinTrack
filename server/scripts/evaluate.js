require("dotenv").config();
const fs = require("fs");

// Copied from src/data/categoryKeywords.ts (keep in sync)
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

const HF_URL =
    "https://router.huggingface.co/hf-inference/models/facebook/bart-large-mnli";

function keywordCategorize(name) {
    const n = name.toLowerCase();
    for (const [k, c] of Object.entries(CATEGORY_KEYWORDS)) {
        if (n.includes(k)) return c;
    }
    return "Uncategorized";
}

async function modelCategorize(text) {
    const res = await fetch(HF_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.HF_API_TOKEN}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            inputs: text,
            parameters: { candidate_labels: CATEGORIES },
        }),
    });
    if (!res.ok) throw new Error(`HF ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data[0].label : data.labels[0];
}

(async () => {
    const rows = fs.readFileSync(__dirname + "/test-set.csv", "utf8")
        .trim().split("\n").slice(1)
        .map((l) => {
            const i = l.lastIndexOf(",");
            return { description: l.slice(0, i), truth: l.slice(i + 1).trim() };
        });

    let kwOk = 0, mlOk = 0, agree = 0, comboOk = 0, n = 0;
    const disagreements = [];

    for (const r of rows) {
        const kw = keywordCategorize(r.description);
        let ml;
        try { ml = await modelCategorize(r.description); }
        catch (e) { console.error("skip", r.description, e.message); continue; }

        n++;
        if (kw === r.truth) kwOk++;
        if (ml === r.truth) mlOk++;
        if (kw === ml) agree++;
        const combo = kw !== "Uncategorized" ? kw : ml;
        if (combo === r.truth) comboOk++;
        if (kw !== ml) disagreements.push({ ...r, kw, ml });

        await new Promise((res) => setTimeout(res, 300)); // be gentle on rate limits
    }

    const pct = (x) => ((x / n) * 100).toFixed(1) + "%";
    console.log(`\nSamples: ${n}`);
    console.log(`Keyword accuracy:   ${pct(kwOk)}`);
    console.log(`Model accuracy:     ${pct(mlOk)}`);
    console.log(`Combined accuracy:  ${pct(comboOk)}`);
    console.log(`Agreement rate:     ${pct(agree)}\n`);
    console.log("Disagreements:");
    console.table(disagreements);
})();