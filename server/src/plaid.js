import { Router } from "express";
import { plaidClient } from "./plaidClient.js";

const router = Router();

// Creates a fake sandbox bank connection and exchanges it for an access token.
router.post("/connect-sandbox", async (req, res) => {
    try {
        const created = await plaidClient.sandboxPublicTokenCreate({
            institution_id: "ins_109508", // Plaid's sandbox test bank
            initial_products: ["transactions"],
        });
        const exchanged = await plaidClient.itemPublicTokenExchange({
            public_token: created.data.public_token,
        });

        const accessToken = exchanged.data.access_token;
        // TODO: save accessToken in MongoDB tied to req.user (never send it to the app)

        res.json({ connected: true });
    } catch (error) {
        console.error("Plaid connect failed:", error.response?.data || error);
        res.status(500).json({ error: "plaid connect failed" });
    }
});

export default router;