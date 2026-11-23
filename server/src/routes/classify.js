import { Router } from "express";
import { pipeline } from "@huggingface/transformers";

const router = Router();

let classifierPromise = null;
export function loadClassifier() {
    if (!classifierPromise) {
        classifierPromise = pipeline(
            "zero-shot-classification",
            "Xenova/nli-deberta-v3-xsmall"
        );
    }
    return classifierPromise;
}

router.post("/", async (req, res) => {
    try {
        const { description, categories } = req.body;
        if (!description || !Array.isArray(categories) || categories.length === 0) {
            return res.status(400).json({ error: "description and categories required" });
        }
        const classifier = await loadClassifier();
        const out = await classifier(description, categories);
        res.json({ category: out.labels[0], confidence: out.scores[0] });
    } catch (error) {
        console.error("Classification failed:", error);
        res.status(500).json({ error: "classification failed" });
    }
});

export default router;