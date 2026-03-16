/**
 * Client-side helpers for dashboard data.
 * Fetches GHL token from /api/auth/ghl-token then calls /api/gh/*.
 * Polling should respect proxy TTLs (e.g. 5 min for metrics, 2 min for pipelines).
 */

const API_GH = "/api/gh";
const API_GHL_TOKEN = "/api/auth/ghl-token";

export interface GhlTokenResponse {
  token: string;
  locationId?: string;
}

export async function getGhlToken(): Promise<GhlTokenResponse | null> {
  const res = await fetch(API_GHL_TOKEN, { credentials: "include" });
  if (!res.ok) return null;
  return res.json();
}

export async function fetchViaProxy<T = unknown>(
  path: string,
  token: string,
  init?: RequestInit
): Promise<{ data: T; fromCache?: boolean }> {
  const res = await fetch(`${API_GH}/${path}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error ?? "Request failed");
  }
  return res.json();
}

/** 5 minutes in ms — matches proxy METRICS TTL for dashboard summary. */
export const DASHBOARD_POLL_INTERVAL_MS = 5 * 60 * 1000;
