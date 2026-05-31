"use client";

import { getSupabase, isSupabaseConfigured } from "@/lib/supabaseClient";

/**
 * Drop-in replacement for fetch() when calling our /api/ai/* endpoints.
 *
 * It attaches the current user's Supabase access token as a Bearer header so
 * the server can verify the caller (see src/lib/serverAuth.ts). Everything else
 * — method, body, content-type — is passed straight through, so call sites
 * change by name only.
 */
export async function aiFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (isSupabaseConfigured) {
    try {
      const { data } = await getSupabase().auth.getSession();
      const token = data.session?.access_token;
      if (token) headers.set("Authorization", `Bearer ${token}`);
    } catch {
      // No session token available — let the request go and the server decide.
    }
  }

  return fetch(input, { ...init, headers });
}
