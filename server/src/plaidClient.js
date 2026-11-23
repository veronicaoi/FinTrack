import * as plaidPkg from "plaid";

const plaid = plaidPkg.default ?? plaidPkg;
const { Configuration, PlaidApi, PlaidEnvironments } = plaid;

const configuration = new Configuration({
    basePath: PlaidEnvironments.sandbox,
    baseOptions: {
        headers: {
            "PLAID-CLIENT-ID": process.env.PLAID_CLIENT_ID,
            "PLAID-SECRET": process.env.PLAID_SECRET,
        },
    },
});

export const plaidClient = new PlaidApi(configuration);