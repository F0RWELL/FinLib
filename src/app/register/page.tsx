"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { PhoneFrame } from "@/components/ui/PhoneFrame";
import { Field } from "@/components/ui/Field";
import { validateRegister, hasErrors } from "@/lib/validation";
import { signUp, signInGuest } from "@/lib/auth";
import { ConsentNote } from "@/components/legal/ConsentNote";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (key: string, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");
    const v = validateRegister(form);
    setErrors(v);
    if (hasErrors(v)) return;

    setBusy(true);
    const res = await signUp({
      name: form.name,
      email: form.email,
      password: form.password,
    });
    if (!res.ok) {
      setBusy(false);
      setServerError(res.error);
      return;
    }
    router.push("/home");
  };

  const continueAsGuest = async () => {
    setServerError("");
    setBusy(true);
    const res = await signInGuest();
    if (!res.ok) {
      setBusy(false);
      setServerError(res.error);
      return;
    }
    router.push("/home");
  };

  return (
    <PhoneFrame>
    <AuthCard
      title="Создайте аккаунт"
      subtitle="Аккаунт сохранит ваши данные и добавит доверия. Но можно и без него."
    >
      <form onSubmit={submit} noValidate>
        <Field label="Имя" error={errors.name}>
          <input
            className="input"
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="Как к вам обращаться"
          />
        </Field>
        <Field label="Email" error={errors.email}>
          <input
            className="input"
            type="email"
            value={form.email}
            onChange={(e) => update("email", e.target.value)}
            placeholder="you@example.com"
          />
        </Field>
        <Field label="Пароль" error={errors.password} hint="Минимум 6 символов">
          <input
            className="input"
            type="password"
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
            placeholder="••••••"
          />
        </Field>
        <Field label="Повторите пароль" error={errors.confirmPassword}>
          <input
            className="input"
            type="password"
            value={form.confirmPassword}
            onChange={(e) => update("confirmPassword", e.target.value)}
            placeholder="••••••"
          />
        </Field>

        {serverError && (
          <p className="mb-3 rounded-lg bg-zone-redbg px-3 py-2 text-sm text-zone-red">
            {serverError}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
          {busy ? "Создаём аккаунт…" : "Зарегистрироваться"}
          <ArrowRight className="h-4 w-4" />
        </button>

        <ConsentNote action="Нажимая «Зарегистрироваться»" />
      </form>

      <div className="my-4 flex items-center gap-3 text-xs text-ink-400">
        <span className="h-px flex-1 bg-slate-100" />
        или
        <span className="h-px flex-1 bg-slate-100" />
      </div>

      <button
        onClick={continueAsGuest}
        disabled={busy}
        className="btn-secondary w-full disabled:opacity-60"
      >
        Продолжить без регистрации
      </button>

      <p className="mt-5 text-center text-sm text-ink-500">
        Уже есть аккаунт?{" "}
        <Link href="/login" replace className="font-semibold text-brand-600">
          Войти
        </Link>
      </p>
    </AuthCard>
    </PhoneFrame>
  );
}
