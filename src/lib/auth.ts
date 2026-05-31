"use client";

import { getSupabase } from "@/lib/supabaseClient";
import type { User as AppUser } from "@/types/user";
import type { User as SupabaseUser } from "@supabase/supabase-js";

/**
 * Auth helpers over Supabase Auth. Guests get a real (anonymous) auth user, so
 * their data already lives in the cloud under Row-Level Security; registering
 * later just attaches an email + password to that SAME user, keeping every row.
 *
 * All functions return a small {ok,error} result so the existing form pages can
 * stay almost unchanged.
 */

export type AuthResult =
  | { ok: true; user: AppUser }
  | { ok: false; error: string };

/** Map a Supabase auth user onto the app's User shape. */
function toAppUser(u: SupabaseUser): AppUser {
  const meta = (u.user_metadata ?? {}) as { name?: string };
  return {
    id: u.id,
    name: meta.name?.trim() || (u.email ? u.email.split("@")[0] : "Гость"),
    email: u.email ?? "",
    isDemo: false,
    createdAt: u.created_at ?? new Date().toISOString(),
  };
}

/** True when the session belongs to an anonymous (guest) user. */
export function isAnonymous(u: SupabaseUser | null): boolean {
  return Boolean(u?.is_anonymous);
}

/** The currently signed-in auth user, or null. */
export async function getSessionUser(): Promise<SupabaseUser | null> {
  const { data } = await getSupabase().auth.getUser();
  return data.user ?? null;
}

/** Start (or reuse) an anonymous guest session. */
export async function signInGuest(): Promise<AuthResult> {
  const sb = getSupabase();
  // Reuse only an existing anonymous session. If a registered user was signed
  // in earlier, "Войти без регистрации" must switch to a clean guest account,
  // not keep showing the registered account's cloud data.
  const existing = (await sb.auth.getUser()).data.user;
  if (existing && isAnonymous(existing)) {
    return { ok: true, user: toAppUser(existing) };
  }
  if (existing) {
    await sb.auth.signOut();
  }

  const { data, error } = await sb.auth.signInAnonymously();
  if (error || !data.user) {
    return { ok: false, error: error?.message ?? "Не удалось войти как гость" };
  }
  return { ok: true, user: toAppUser(data.user) };
}

export async function signIn(
  email: string,
  password: string
): Promise<AuthResult> {
  const { data, error } = await getSupabase().auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error || !data.user) {
    return { ok: false, error: translate(error?.message) };
  }
  return { ok: true, user: toAppUser(data.user) };
}

export async function signUp(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  const sb = getSupabase();
  const name = input.name.trim();
  const email = input.email.trim();
  const password = input.password;

  // If the current session is an anonymous guest, "upgrade" it in place so all
  // of the guest's data stays attached to the same user id.
  const current = (await sb.auth.getUser()).data.user;
  if (current && isAnonymous(current)) {
    const { data, error } = await sb.auth.updateUser({
      email,
      password,
      data: { name },
    });
    if (error || !data.user) {
      return { ok: false, error: translate(error?.message) };
    }
    return { ok: true, user: toAppUser(data.user) };
  }

  // Otherwise create a brand-new account.
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: { data: { name } },
  });
  if (error || !data.user) {
    return { ok: false, error: translate(error?.message) };
  }
  return { ok: true, user: toAppUser(data.user) };
}

export async function signOut(): Promise<void> {
  await getSupabase().auth.signOut();
}

/** Turn the most common Supabase auth errors into plain Russian. */
function translate(message?: string): string {
  if (!message) return "Что-то пошло не так. Попробуйте ещё раз.";
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Неверный email или пароль";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Аккаунт с таким email уже существует";
  if (m.includes("password")) return "Пароль слишком короткий (минимум 6 символов)";
  if (m.includes("email")) return "Проверьте правильность email";
  return message;
}

export { toAppUser };
