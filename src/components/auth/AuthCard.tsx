"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  // Go back to wherever the user opened this from (e.g. the /home menu for a
  // signed-in guest), not always the auth landing. Fall back to "/" on a
  // cold open with no in-app history.
  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };
  return (
    <div className="flex flex-1 flex-col overflow-y-auto px-6 pb-8 pt-6">
      <button
        type="button"
        onClick={goBack}
        className="inline-flex w-fit items-center gap-1 text-sm text-ink-500 hover:text-ink-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Назад
      </button>
      <div className="mb-6 mt-6 flex justify-center">
        <Logo href="/" />
      </div>
      <div className="card p-6 sm:p-7">
        <h1 className="text-2xl font-bold text-ink-900">{title}</h1>
        <p className="mt-1 text-sm text-ink-500">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
