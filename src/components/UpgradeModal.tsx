"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Crown,
  Check,
  QrCode,
  Loader2,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  LogIn,
  UserPlus,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { PRO_PRICE_RUB, PRO_BENEFITS } from "@/lib/plan";

type Step = "offer" | "pay" | "success";

/**
 * Freemium upgrade + (mock) payment flow for FinLib Pro.
 *
 * IMPORTANT — personal-data note: by design we DON'T collect card data here.
 * In a real product the checkout redirects to a certified acquirer / payment
 * provider (PCI DSS), so card details are entered on their side and never touch
 * our servers — that's what 152-ФЗ and PCI DSS require. This screen is just a
 * QR-code stub that flips the local plan flag so Pro can be demoed; no real
 * money moves and no sensitive data is captured.
 */
export function UpgradeModal({
  open,
  onClose,
  isPro,
  isGuest = false,
  reason,
  onUpgrade,
  onDowngrade,
}: {
  open: boolean;
  onClose: () => void;
  isPro: boolean;
  /** Guests can't buy Pro — they're sent to register/login first. */
  isGuest?: boolean;
  /** Optional context line, e.g. why the paywall appeared. */
  reason?: string;
  onUpgrade: () => void;
  onDowngrade?: () => void;
}) {
  const [step, setStep] = useState<Step>("offer");
  const [processing, setProcessing] = useState(false);

  // Reset to the first step whenever the modal is (re)opened.
  useEffect(() => {
    if (open) {
      setStep("offer");
      setProcessing(false);
    }
  }, [open]);

  const pay = () => {
    setProcessing(true);
    // Simulate the acquirer confirming payment, then unlock Pro locally.
    setTimeout(() => {
      onUpgrade();
      setProcessing(false);
      setStep("success");
    }, 1100);
  };

  const title = isGuest
    ? "Нужен аккаунт"
    : step === "success"
      ? "Готово"
      : step === "pay"
        ? "Оплата"
        : isPro
          ? "Подписка FinLib Pro"
          : "FinLib Pro";

  return (
    <Modal open={open} onClose={onClose} title={title}>
      {/* Guests must sign in before buying — purchase stays tied to an account */}
      {isGuest ? (
        <div>
          {reason && (
            <p className="mb-3 rounded-xl bg-brand-50 px-3 py-2.5 text-sm text-brand-700">
              {reason}
            </p>
          )}
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-brand-600 text-white">
              <Crown className="h-6 w-6" />
            </span>
            <div>
              <p className="text-base font-bold text-ink-900">FinLib Pro</p>
              <p className="text-xs text-ink-500">
                Подписка привязывается к аккаунту
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-ink-600">
            Чтобы оформить Pro, войдите или создайте аккаунт. Так подписка
            сохранится за вами и будет доступна на любом устройстве, а ваши
            данные не потеряются.
          </p>

          <ul className="mt-4 space-y-2">
            {PRO_BENEFITS.map((b) => (
              <BenefitRow key={b} text={b} />
            ))}
          </ul>

          <Link href="/register" onClick={onClose} className="btn-primary mt-5 w-full">
            <UserPlus className="h-4 w-4" />
            Создать аккаунт
          </Link>
          <Link href="/login" onClick={onClose} className="btn-secondary mt-2 w-full">
            <LogIn className="h-4 w-4" />
            У меня уже есть аккаунт
          </Link>
        </div>
      ) : isPro && step === "offer" ? (
        <div>
          <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-50 to-brand-50 p-4">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-amber-400/90 text-white">
              <Crown className="h-6 w-6" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink-900">Подписка активна</p>
              <p className="text-xs text-ink-500">
                Вам доступны все возможности Pro.
              </p>
            </div>
          </div>
          <ul className="mt-4 space-y-2">
            {PRO_BENEFITS.map((b) => (
              <BenefitRow key={b} text={b} />
            ))}
          </ul>
          {onDowngrade && (
            <button
              onClick={() => {
                onDowngrade();
                onClose();
              }}
              className="btn-secondary mt-5 w-full"
            >
              Отменить подписку
            </button>
          )}
          <p className="mt-3 text-center text-[11px] text-ink-400">
            Демо-режим: оплата имитируется, реальные средства не списываются.
          </p>
        </div>
      ) : step === "offer" ? (
        <div>
          {reason && (
            <p className="mb-3 rounded-xl bg-brand-50 px-3 py-2.5 text-sm text-brand-700">
              {reason}
            </p>
          )}
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-brand-600 text-white">
              <Crown className="h-6 w-6" />
            </span>
            <div>
              <p className="text-base font-bold text-ink-900">FinLib Pro</p>
              <p className="text-xs text-ink-500">
                Полный доступ к ИИ без ограничений
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-2">
            {PRO_BENEFITS.map((b) => (
              <BenefitRow key={b} text={b} />
            ))}
          </ul>

          <div className="mt-5 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-ink-900">
              {PRO_PRICE_RUB} ₽
            </span>
            <span className="text-sm text-ink-500">/ месяц</span>
          </div>

          <button
            onClick={() => setStep("pay")}
            className="btn-primary mt-4 w-full"
          >
            <Sparkles className="h-4 w-4" />
            Оформить Pro
          </button>
          <p className="mt-3 text-center text-[11px] text-ink-400">
            Можно отменить в любой момент. Демо-режим — реальная оплата не
            производится.
          </p>
        </div>
      ) : step === "pay" ? (
        <div>
          <div className="mb-4 flex items-baseline justify-between">
            <span className="text-sm text-ink-500">К оплате</span>
            <span className="text-lg font-bold text-ink-900">
              {PRO_PRICE_RUB} ₽
              <span className="text-sm font-normal text-ink-500"> / мес</span>
            </span>
          </div>

          {/* QR stub */}
          <div className="flex flex-col items-center text-center">
            <div className="grid h-44 w-44 place-items-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 text-ink-300">
              <QrCode className="h-16 w-16" />
            </div>
            <p className="mt-3 text-sm font-medium text-ink-700">
              Отсканируйте QR-код в приложении банка
            </p>
          </div>

          {/* Personal-data / security note */}
          <div className="mt-4 flex gap-2.5 rounded-xl bg-slate-50 px-3 py-3 text-left">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <p className="text-xs leading-relaxed text-ink-500">
              В реальном продукте оплата проходит через сертифицированный
              платёжный сервис (эквайер). Платёжные данные вводятся на его
              стороне и не попадают на наши серверы — так требуют 152-ФЗ и
              стандарт PCI DSS. Сейчас это демонстрационная заглушка.
            </p>
          </div>

          <button
            onClick={pay}
            disabled={processing}
            className="btn-primary mt-5 w-full"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Подтверждаем оплату…
              </>
            ) : (
              <>Активировать Pro (демо)</>
            )}
          </button>

          <button
            onClick={() => setStep("offer")}
            className="mt-4 inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Назад
          </button>
        </div>
      ) : (
        // success
        <div className="py-2 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-zone-greenbg text-zone-green">
            <Check className="h-8 w-8" />
          </span>
          <p className="mt-4 text-lg font-bold text-ink-900">
            Добро пожаловать в Pro!
          </p>
          <p className="mt-1 text-sm text-ink-500">
            ИИ-помощник и отчёты теперь без ограничений.
          </p>
          <button onClick={onClose} className="btn-primary mt-5 w-full">
            Отлично
          </button>
        </div>
      )}
    </Modal>
  );
}

function BenefitRow({ text }: { text: string }) {
  return (
    <li className="flex items-start gap-2.5 text-sm text-ink-700">
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-zone-greenbg text-zone-green">
        <Check className="h-3.5 w-3.5" />
      </span>
      {text}
    </li>
  );
}
