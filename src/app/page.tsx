"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, UserPlus, ArrowRight, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { PhoneFrame } from "@/components/ui/PhoneFrame";
import { signInGuest } from "@/lib/auth";
import { ConsentNote } from "@/components/legal/ConsentNote";

export default function AuthEntryPage() {
  const router = useRouter();
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestError, setGuestError] = useState("");

  const continueAsGuest = async () => {
    setGuestError("");
    setGuestBusy(true);
    const res = await signInGuest();
    if (!res.ok) {
      setGuestBusy(false);
      setGuestError(res.error);
      return;
    }
    router.push("/home");
  };

  return (
    <PhoneFrame>
      <div className="flex flex-1 flex-col px-6 pb-7 pt-14">
        {/* Brand */}
        <div className="flex flex-col items-center text-center">
          <Logo href="/" />
          <h1 className="mt-7 text-2xl font-bold tracking-tight text-ink-900">
            Деньги под контролем
          </h1>
          <p className="mt-2 max-w-[18rem] text-sm text-ink-500">
            Простой учёт доходов и расходов: фото чека, оценка трат и понятный
            отчёт от ИИ.
          </p>
        </div>

        {/* Auth choice */}
        <div className="mt-10 flex flex-1 flex-col justify-center">
          <div className="card p-6">
            <p className="text-center text-sm font-medium text-ink-500">
              Войдите или создайте аккаунт
            </p>
            <Link href="/login" className="btn-primary mt-4 w-full">
              <LogIn className="h-4 w-4" />
              Войти
            </Link>
            <Link href="/register" className="btn-secondary mt-3 w-full">
              <UserPlus className="h-4 w-4" />
              Регистрация
            </Link>
          </div>

          <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-ink-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            Данные надёжно хранятся в облаке и доступны только вам
          </p>
        </div>

        {/* Guest */}
        {guestError && (
          <p className="mt-4 rounded-lg bg-zone-redbg px-3 py-2 text-center text-sm text-zone-red">
            {guestError}
          </p>
        )}
        <button
          onClick={continueAsGuest}
          disabled={guestBusy}
          className="btn-ghost mt-6 w-full text-ink-500 disabled:opacity-60"
        >
          {guestBusy ? "Входим…" : "Войти без регистрации"}
          <ArrowRight className="h-4 w-4" />
        </button>

        <ConsentNote action="Продолжая" />
      </div>
    </PhoneFrame>
  );
}
