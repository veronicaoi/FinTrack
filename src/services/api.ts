import { getIdToken } from "@/services/authService";

// Use your computer's current IPv4 address (run `ipconfig` to check).
const API_BASE_URL = "http://192.168.0.157:3000";

interface CreateTransactionInput {
  merchantName: string;
  amount: number;
  category: string;
  type: "expense" | "income";
  date: string; // ISO string
}

async function authorizedFetch(path: string, options: RequestInit = {}) {
  const token = await getIdToken();
  if (!token) throw new Error("Not authenticated — please log in again.");

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  if (response.status === 204) return null;
  return response.json();
}


export function connectPlaidSandbox() {
  return authorizedFetch("/plaid/connect-sandbox", { method: "POST" });
}

export function createTransaction(input: CreateTransactionInput) {
  return authorizedFetch("/transactions", { method: "POST", body: JSON.stringify(input) });
}

export function fetchTransactions() {
  return authorizedFetch("/transactions");
}

export function seedTransactions() {
  return authorizedFetch("/transactions/seed", { method: "POST" });
}

export function fetchCategories() {
  return authorizedFetch("/categories");
}

export function createCategory(name: string, limit?: number) {
  return authorizedFetch("/categories", { method: "POST", body: JSON.stringify({ name, limit }) });
}

export function deleteCategory(id: string) {
  return authorizedFetch(`/categories/${id}`, { method: "DELETE" });
}

export function classifyRemote(description: string, categories: string[]) {
  return authorizedFetch("/classify", {
    method: "POST",
    body: JSON.stringify({ description, categories }),
  }) as Promise<{ category: string; confidence: number }>;
}