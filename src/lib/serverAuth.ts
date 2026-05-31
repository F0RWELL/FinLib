import { createClient } from "@supabase/supabase-js";

/**
 * Server-side auth guard for the /api/ai/* routes.
 *
 * The browser attaches the signed-in user's Supabase access token (see
 * src/lib/aiFetch.ts). Here we verify that token against Supabase before the
 * request is allowed to spend our AI quota. Every real app user — including
 * anonymous guests — has a token, so this is invisible in normal use but blocks
 * anyone hitting the endpoints directly from the open internet.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

// Only enforce auth when Supabase is actually configured. A local/demo setup
// without Supabase has no real tokens to check and still runs on mock data, so
// there is nothing to protect — locking the routes there would just break it.
export const authEnforced = Boolean(url && anon);

/** The verified user for this request, or null when the token is missing/invalid. */
export async function getRequestUser(
  request: Request
): Promise<{ id: string } | null> {
  if (!authEnforced) return { id: "dev" };

  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";
  if (!token) return null;

  const supabase = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id };
}
