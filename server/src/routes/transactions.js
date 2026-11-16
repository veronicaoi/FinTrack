import express from "express";
import { getDb } from "../db.js";

const router = express.Router();

router.post("/", async (req, res) => {
  const { merchantName, amount, category, type, date } = req.body;
  if (!merchantName || typeof amount !== "number") {
    return res.status(400).json({ error: "merchantName and a numeric amount are required." });
  }

  const parsedDate = date ? new Date(date) : new Date();
  if (isNaN(parsedDate.getTime())) {
    return res.status(400).json({ error: "Invalid date." });
  }

  const db = getDb();
  const result = await db.collection("transactions").insertOne({
    ownerId: req.userId,
    merchantName,
    amount,
    category: category || "Uncategorized",
    type: type === "income" ? "income" : "expense",
    createdAt: parsedDate,
  });

  res.status(201).json({ insertedId: result.insertedId });
});

router.get("/", async (req, res) => {
  const db = getDb();
  const transactions = await db
      .collection("transactions")
      .find({ ownerId: req.userId })
      .sort({ createdAt: -1 })
      .toArray();

  res.json(transactions);
});

// DEV ONLY: seeds 14 days of sample spending for the logged-in user.
// Calling it twice duplicates the data; remove after the demo.
router.post("/seed", async (req, res) => {
  const samples = [
    ["Starbucks", "Dining", 6.5],
    ["Chipotle", "Dining", 12.25],
    ["Publix", "Groceries", 48.9],
    ["Shell", "Transportation", 35.0],
    ["Uber", "Transportation", 14.75],
    ["Netflix", "Subscriptions", 15.49],
    ["Spotify", "Subscriptions", 10.99],
  ];

  const docs = [];
  for (let daysAgo = 0; daysAgo < 14; daysAgo++) {
    const count = 1 + Math.floor(Math.random() * 3); // 1-3 per day
    for (let i = 0; i < count; i++) {
      const [merchantName, category, base] = samples[Math.floor(Math.random() * samples.length)];
      docs.push({
        ownerId: req.userId,
        merchantName,
        category,
        amount: Math.round(base * (0.8 + Math.random() * 0.4) * 100) / 100,
        createdAt: new Date(Date.now() - daysAgo * 86400000),
      });
    }
  }

  await getDb().collection("transactions").insertMany(docs);
  res.status(201).json({ inserted: docs.length });
});

export default router;