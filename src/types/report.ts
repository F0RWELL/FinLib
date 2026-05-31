/**
 * A generated AI report kept in the user's local history so they can re-read
 * past analyses without spending another generation. Stored per owner in
 * localStorage alongside income/expenses (see storage.ts).
 */
export interface SavedReport {
  id: string;
  /** Period the report covers (periodKey form, e.g. "m-2026-05"). */
  periodKey: string;
  /** Human label for the period, e.g. "Май 2026 г." */
  periodLabel: string;
  /** The AI-written text. */
  report: string;
  /** True when produced by the offline mock provider (demo mode). */
  isMock: boolean;
  /** ISO timestamp the report was generated. */
  createdAt: string;
  totalIncome: number;
  totalExpense: number;
  balance: number;
}
