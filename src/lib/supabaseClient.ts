"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Single browser-side Supabase client for the whole app.
 *
 * The session (incl. anonymous guest sessions) is persisted in localStorage and
 * auto-refreshed, so a reload keeps the user signed in. The anon public key is
 * safe to ship to the browser — Row-Level Security (see supabase/schema.sql) is
 * what guarantees a user only ever sees their own rows.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True only when both env vars are present, so the UI can warn nicely. */
export const isSupabaseConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

/**
 * Lazily create (and reuse) the client. Throws a clear error if the env vars
 * are missing so we fail loudly in dev instead of with a cryptic network error.
 */
export function getSupabase(): SupabaseClient {
  if (!url || !anonKey) {
    throw new Error(
      "Supabase не настроен: задайте NEXT_PUBLIC_SUPABASE_URL и NEXT_PUBLIC_SUPABASE_ANON_KEY в .env.local"
    );
  }
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}
