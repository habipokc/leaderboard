import type {
  EarnResult,
  LastRewards,
  LeaderboardRow,
  MeResult,
  PlayAsResponse,
  PoolStatus,
} from "./types";

const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);

  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, body.error ?? `request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function playAs(playerId?: string): Promise<PlayAsResponse> {
  return request<PlayAsResponse>("/auth/play-as", {
    method: "POST",
    body: JSON.stringify(playerId ? { playerId } : {}),
  });
}

// Demo kısayolları: her UI durumunu temsil eden gerçek playerId'ler (null = o ölçekte yok).
export interface DemoSamples {
  top1: string | null;
  mid: string | null;
  outside: string | null;
  unranked: string | null;
}

export function fetchDemoSamples(): Promise<DemoSamples> {
  return request<DemoSamples>("/auth/samples");
}

export function fetchTop100(token: string): Promise<LeaderboardRow[]> {
  return request<LeaderboardRow[]>("/leaderboard/top", {}, token);
}

export function fetchMe(token: string): Promise<MeResult> {
  return request<MeResult>("/leaderboard/me", {}, token);
}

export function fetchPool(token: string): Promise<PoolStatus> {
  return request<PoolStatus>("/pool/current", {}, token);
}

export function earn(token: string): Promise<EarnResult> {
  return request<EarnResult>("/score/earn", { method: "POST", body: "{}" }, token);
}

export function fetchLastRewards(token: string): Promise<LastRewards | null> {
  return request<LastRewards | null>("/leaderboard/last-rewards", {}, token);
}

// Admin (x-admin-key korumalı) — demo kontrolleri için.
async function adminRequest<T>(path: string, adminKey: string, body: unknown = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-admin-key": adminKey },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new ApiError(res.status, `admin request failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export function adminEndWeek(adminKey: string): Promise<{ ok: boolean; jobId: string }> {
  return adminRequest("/admin/end-week", adminKey);
}

export function adminSim(
  adminKey: string,
  action: "start" | "stop",
  rate?: number,
): Promise<{ ok: boolean; enabled: boolean; rate: number }> {
  return adminRequest(`/admin/sim/${action}`, adminKey, action === "start" && rate ? { rate } : {});
}

export function adminReset(
  adminKey: string,
): Promise<{ ok: boolean; players: number; unranked: number; week: string; poolKurus: string }> {
  return adminRequest("/admin/reset", adminKey);
}

export { ApiError };
