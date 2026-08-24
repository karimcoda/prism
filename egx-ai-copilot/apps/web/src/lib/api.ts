const API_URL = process.env.API_URL ?? "http://localhost:4000/api/v1";

export interface IndexItem {
  index_code: string;
  value: number;
  change_pct: number;
}

export interface OpportunityItem {
  ticker: string;
  smart_score: number;
  stars: number;
  reason_ar: string;
}

export interface CompanyDetail {
  ticker: string;
  name_ar: string;
  sector: string | null;
  summary_ar: string | null;
  smart_score: number;
  smart_score_explanation_ar: string;
  company_health: { profitability: number; debt: number; cash_flow: number; growth: number };
  valuation: { current_price: number; fair_value: number; gap_pct: number } | null;
  technical: { trend: "uptrend" | "downtrend" | "sideways"; support: number; resistance: number } | null;
}

// Server Components fetch straight from the API on every request — the
// Frontend never touches raw data or computes anything itself, per
// 03-Software-Architecture.md's core rule. `no-store` keeps Smart Score
// and prices from going stale behind Next's own fetch cache; the API's
// own cache-first layer (13-Cache-Engine.md) is what actually protects
// the backend from repeat load.
async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`API ${path} failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export interface CompanyListItem {
  ticker: string;
  name_ar: string;
  sector: string | null;
  last_price: number | null;
  change_pct: number | null;
}

export async function getCompanies(): Promise<CompanyListItem[]> {
  const data = await apiGet<{ items: CompanyListItem[] }>("/companies");
  return data.items;
}

export async function getIndices(): Promise<IndexItem[]> {
  const data = await apiGet<{ items: IndexItem[] }>("/market/indices");
  return data.items;
}

export async function getTopOpportunities(limit = 6): Promise<OpportunityItem[]> {
  const data = await apiGet<{ items: OpportunityItem[] }>(`/market/top-opportunities?limit=${limit}`);
  return data.items;
}

export async function getCompany(ticker: string): Promise<CompanyDetail | null> {
  try {
    return await apiGet<CompanyDetail>(`/companies/${encodeURIComponent(ticker)}`);
  } catch {
    return null;
  }
}
