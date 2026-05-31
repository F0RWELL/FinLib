import Link from "next/link";

/**
 * The tiny grey line shown under a primary button on the auth screens:
 * "Нажимая «…», вы соглашаетесь с Условиями и Политикой конфиденциальности."
 *
 * Zero-friction consent — no checkbox, the user just presses the same button.
 * `action` is the leading clause, e.g. 'Нажимая «Зарегистрироваться»'.
 */
export function ConsentNote({ action }: { action: string }) {
  return (
    <p className="mt-3 text-center text-xs leading-relaxed text-ink-400">
      {action}, вы соглашаетесь с{" "}
      <Link href="/terms" className="font-medium text-ink-500 underline underline-offset-2 hover:text-brand-600">
        Условиями
      </Link>{" "}
      и{" "}
      <Link href="/privacy" className="font-medium text-ink-500 underline underline-offset-2 hover:text-brand-600">
        Политикой конфиденциальности
      </Link>
      .
    </p>
  );
}
