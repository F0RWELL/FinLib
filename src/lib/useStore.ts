"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ExpenseEntry, IncomeEntry, Settings } from "@/types/finance";
import type { Billing } from "@/types/billing";
import type { SavedReport } from "@/types/report";
import type { User } from "@/types/user";
import * as db from "@/lib/db";
import { getSessionUser, isAnonymous, signOut, toAppUser } from "@/lib/auth";
import {
  emptyBilling,
  isPro as billingIsPro,
  chatRemaining as calcChatRemaining,
  reportRemaining as calcReportRemaining,
  recordChat,
  recordReport,
  withPlan,
} from "@/lib/plan";

interface StoreState {
  ready: boolean;
  owner: string | null;
  user: User | null;
  isGuest: boolean;
  income: IncomeEntry[];
  expenses: ExpenseEntry[];
  settings: Settings;
  billing: Billing;
  reports: SavedReport[];
}

const EMPTY: StoreState = {
  ready: false,
  owner: null,
  user: null,
  isGuest: false,
  income: [],
  expenses: [],
  settings: db.DEFAULT_SETTINGS,
  billing: emptyBilling(),
  reports: [],
};

/**
 * Client hook over the Supabase cloud repository. Resolves the signed-in user
 * (a registered account or an anonymous guest), loads their data and exposes
 * async mutations that keep the cloud and local React state in sync. UI updates
 * optimistically; the network write follows and a failure triggers a resync.
 */
export function useStore(options: { requireSession?: boolean } = {}) {
  const router = useRouter();
  const [state, setState] = useState<StoreState>(EMPTY);

  const load = useCallback(async () => {
    let authUser;
    try {
      authUser = await getSessionUser();
    } catch {
      // Supabase not configured yet — fail soft so the app can render.
      setState({ ...EMPTY, ready: true });
      return;
    }

    if (!authUser) {
      if (options.requireSession) router.replace("/");
      setState({ ...EMPTY, ready: true });
      return;
    }

    const data = await db.loadAll(authUser.id);
    setState({
      ready: true,
      owner: authUser.id,
      user: toAppUser(authUser),
      isGuest: isAnonymous(authUser),
      income: data.income,
      expenses: data.expenses,
      settings: data.settings,
      billing: data.billing,
      reports: data.reports,
    });
  }, [options.requireSession, router]);

  // Bootstrap once. React StrictMode (dev) intentionally runs mount effects
  // twice; without this guard that fires the initial session+data load — and
  // any anonymous sign-in it triggers — a second time, so a single page open
  // looks like "2 requests from one endpoint" in the Network tab. The ref
  // persists across the double-invoke, so load() runs exactly once. Manual
  // refreshes still go through the exposed `reload`.
  const bootstrapped = useRef(false);
  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    void load();
  }, [load]);

  /** Resync from the cloud (used to recover from a failed optimistic write). */
  const resync = useCallback(async () => {
    if (!state.owner) return;
    const data = await db.loadAll(state.owner);
    setState((s) => ({ ...s, ...data }));
  }, [state.owner]);

  // ---- Income / Expenses ------------------------------------------------

  const addIncome = useCallback(
    async (entry: Omit<IncomeEntry, "id">) => {
      if (!state.owner) return;
      const created = await db.addIncome(state.owner, entry);
      if (created) {
        setState((s) => ({ ...s, income: [created, ...s.income] }));
      } else {
        void resync();
      }
    },
    [state.owner, resync]
  );

  const addExpense = useCallback(
    async (entry: Omit<ExpenseEntry, "id">) => {
      if (!state.owner) return;
      const created = await db.addExpense(state.owner, entry);
      if (created) {
        setState((s) => ({ ...s, expenses: [created, ...s.expenses] }));
      } else {
        void resync();
      }
    },
    [state.owner, resync]
  );

  const updateExpense = useCallback(
    async (id: string, patch: Partial<ExpenseEntry>) => {
      if (!state.owner) return;
      setState((s) => ({
        ...s,
        expenses: s.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));
      await db.updateExpense(id, patch);
    },
    [state.owner]
  );

  const removeIncome = useCallback(
    async (id: string) => {
      if (!state.owner) return;
      setState((s) => ({ ...s, income: s.income.filter((e) => e.id !== id) }));
      await db.deleteIncome(id);
    },
    [state.owner]
  );

  const removeExpense = useCallback(
    async (id: string) => {
      if (!state.owner) return;
      setState((s) => ({
        ...s,
        expenses: s.expenses.filter((e) => e.id !== id),
      }));
      await db.deleteExpense(id);
    },
    [state.owner]
  );

  const saveSettings = useCallback(
    async (settings: Settings) => {
      if (!state.owner) return;
      setState((s) => ({ ...s, settings }));
      await db.saveSettings(state.owner, settings);
    },
    [state.owner]
  );

  const clearEntries = useCallback(async () => {
    if (!state.owner) return;
    setState((s) => ({ ...s, income: [], expenses: [] }));
    await db.clearEntries(state.owner);
  }, [state.owner]);

  const logout = useCallback(async () => {
    await signOut();
    router.replace("/");
  }, [router]);

  // ---- Billing / plan ---------------------------------------------------

  const upgradeToPro = useCallback(async () => {
    // Pro must be tied to a real account — guests have to register/login first.
    if (!state.owner || state.isGuest) return;
    const next = withPlan(state.billing, "pro");
    setState((s) => ({ ...s, billing: next }));
    await db.saveBilling(state.owner, next);
  }, [state.owner, state.isGuest, state.billing]);

  const downgradeToFree = useCallback(async () => {
    if (!state.owner) return;
    const next = withPlan(state.billing, "free");
    setState((s) => ({ ...s, billing: next }));
    await db.saveBilling(state.owner, next);
  }, [state.owner, state.billing]);

  /** Count one assistant message against the daily free quota. */
  const recordChatUse = useCallback(async () => {
    if (!state.owner) return;
    const next = recordChat(state.billing);
    setState((s) => ({ ...s, billing: next }));
    await db.saveBilling(state.owner, next);
  }, [state.owner, state.billing]);

  /** Count one AI report against the monthly free quota. */
  const recordReportUse = useCallback(async () => {
    if (!state.owner) return;
    const next = recordReport(state.billing);
    setState((s) => ({ ...s, billing: next }));
    await db.saveBilling(state.owner, next);
  }, [state.owner, state.billing]);

  // ---- Report history ---------------------------------------------------

  const saveReport = useCallback(
    async (report: Omit<SavedReport, "id" | "createdAt">) => {
      if (!state.owner) return null;
      const created = await db.addReport(state.owner, report);
      if (created) {
        setState((s) => ({ ...s, reports: [created, ...s.reports] }));
      }
      return created;
    },
    [state.owner]
  );

  const removeReport = useCallback(
    async (id: string) => {
      if (!state.owner) return;
      setState((s) => ({ ...s, reports: s.reports.filter((r) => r.id !== id) }));
      await db.deleteReport(id);
    },
    [state.owner]
  );

  return {
    ...state,
    reload: load,
    addIncome,
    addExpense,
    updateExpense,
    removeIncome,
    removeExpense,
    saveSettings,
    clearEntries,
    logout,
    // billing
    isPro: billingIsPro(state.billing),
    chatRemaining: calcChatRemaining(state.billing),
    reportRemaining: calcReportRemaining(state.billing),
    upgradeToPro,
    downgradeToFree,
    recordChatUse,
    recordReportUse,
    // report history
    saveReport,
    removeReport,
  };
}
