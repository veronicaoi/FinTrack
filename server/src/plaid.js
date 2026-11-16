import express from "express";
import { plaidClient } from "../plaidClient.js";
import { getDb } from "../db.js";

const router = express.Router();

// Links a fake Plaid sandbox bank to this user — no real login needed.
router.post("/sandbox-link", async (req, res) => {
    try {
        const { data: tokenData } = await plaidClient.sandboxPublicTokenCreate({
            institution_id: "ins_109508", // Plaid's generic test institution
            initial_products: ["transactions"],
        });
        const { data: exchangeData } = await plaidClient.itemPublicTokenExchange({
            public_token: tokenData.public_token,
        });

        const db = getDb();
        await db.collection("plaidItems").updateOne(
            { ownerId: req.userId },
            { $set: { accessToken: exchangeData.access_token, itemId: exchangeData.item_id } },
            { upsert: true }
        );

        res.json({ linked: true });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Could not link sandbox account." });
    }
});

// Pulls mock transactions from Plaid, saves new ones into our existing
// transactions collection — Dashboard/charts need zero changes.
router.post("/sync", async (req, res) => {
    const db = getDb();
    const item = await db.collection("plaidItems").findOne({ ownerId: req.userId });
    if (!item) {
        return res.status(400).json({ error: "No linked account. Call /plaid/sandbox-link first." });
    }

    try {
        const { data } = await plaidClient.transactionsSync({ access_token: item.accessToken });

        if (data.added.length > 0) {
            await db.collection("transactions").insertMany(
                data.added.map((t) => ({
                    ownerId: req.userId,
                    merchantName: t.merchant_name || t.name,
                    amount: Math.abs(t.amount),
                    category: t.personal_finance_category?.primary || "Uncategorized",
                    createdAt: new Date(t.date),
                    plaidTransactionId: t.transaction_id,
                }))
            );
        }

        res.json({ imported: data.added.length });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Could not sync from Plaid." });
    }
});

export default router;