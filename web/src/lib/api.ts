const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

export interface Health {
  status: string;
  [key: string]: unknown;
}

export interface AskResponse {
  answer: string;
  cached: boolean;
}

export const getHealth = () => request<Health>("/api/health");

export const ask = (question: string) =>
  request<AskResponse>("/api/ask", { method: "POST", body: JSON.stringify({ question }) });
