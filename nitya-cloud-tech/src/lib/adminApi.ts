"use client";

import { useCallback, useEffect, useState } from "react";

/** Shared fetch helper for the admin screens (all calls go through the proxy). */
export function useAdminApi<T>(path: string, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/proxy/${path}`, { cache: "no-store" });
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body?.error?.message || "Request failed.");
      } else {
        setData(body as T);
      }
    } catch {
      setError("Could not reach the API.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, error, loading, reload: load };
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
    window.location.href = "/admin/login";
    return { ok: false, data: null, message: "Session expired." };
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      ok: false,
      data,
      message:
        (data as { error?: { message?: string } })?.error?.message || "Request failed.",
    };
  }
  return { ok: true, data };
}

export function inr(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}
