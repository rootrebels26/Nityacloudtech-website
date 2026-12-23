"use client";

import { useCallback, useEffect, useState } from "react";

type CacheEntry = { data: unknown; ts: number };
const ADMIN_CACHE = new Map<string, CacheEntry>();
const INFLIGHT = new Map<string, Promise<unknown>>();
const CACHE_TTL_MS = 30_000;

async function fetchAdminJson(path: string): Promise<unknown> {
  const existing = INFLIGHT.get(path);
  if (existing) return existing;
  const req = (async () => {
    const response = await fetch(`/api/admin/proxy/${path}`, { cache: "no-store" });
    if (response.status === 401) {
      window.location.href = "/login";
      throw new Error("UNAUTHENTICATED");
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body?.error?.message || "Request failed.");
    }
    ADMIN_CACHE.set(path, { data: body, ts: Date.now() });
    return body;
  })();
  INFLIGHT.set(path, req);
  try {
    return await req;
  } finally {
    INFLIGHT.delete(path);
  }
}

/** Shared fetch helper for the admin screens (all calls go through the proxy). */
export function useAdminApi<T>(path: string, deps: unknown[] = []) {
  const cached = ADMIN_CACHE.get(path);
  const [data, setData] = useState<T | null>(() => (cached ? (cached.data as T) : null));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!cached);

  const load = useCallback(async (force = false) => {
    const hit = ADMIN_CACHE.get(path);
    if (!hit) setLoading(true);
    setError(null);
    try {
      if (!force && hit && Date.now() - hit.ts < CACHE_TTL_MS) {
        setData(hit.data as T);
        setLoading(false);
        // Background refresh only if older than 5s
        if (Date.now() - hit.ts < 5_000) return;
      }
      const body = await fetchAdminJson(path);
      setData(body as T);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not reach the API.";
      if (msg !== "UNAUTHENTICATED") setError(msg);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") {
        void load(true);
      }
    };
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [load]);

  const reload = useCallback(() => load(true), [load]);

  return { data, error, loading, reload };
}

export async function adminRequest(
  path: string,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  body?: unknown,
): Promise<{ ok: boolean; data: unknown; message?: string }> {
  const isForm = body instanceof FormData;
  const response = await fetch(`/api/admin/proxy/${path}`, {
    method,
    headers: isForm ? undefined : { "Content-Type": "application/json" },
    body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  if (response.status === 401) {
    window.location.href = "/login";
    return { ok: false, data: null, message: "Session expired." };
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errObj = (data as {
      error?: { message?: string; details?: { fields?: { loc?: string; msg?: string }[] } };
    })?.error;
    const firstField = errObj?.details?.fields?.[0];
    const baseMsg = errObj?.message || "Request failed.";
    const message = firstField?.loc
      ? `${baseMsg} (${firstField.loc}: ${firstField.msg || "invalid"})`
      : baseMsg;
    return {
      ok: false,
      data,
      message,
    };
  }
  ADMIN_CACHE.clear();
  return { ok: true, data };
}

export function inr(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}
