import Link from "next/link";

/**
 * FinLib brand mark — three ascending rounded bars (savings growing month over
 * month) with an upward spark over the tallest, set on a blue gradient tile.
 * Reads clearly from favicon size up to the auth-screen header. Pure SVG so it
 * stays crisp on any display and needs no asset pipeline.
 */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span
      className={`grid place-items-center rounded-2xl bg-gradient-to-br from-brand-400 via-brand-500 to-brand-600 text-white shadow-soft ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-[58%] w-[58%]"
        aria-hidden="true"
      >
        {/* ascending bars */}
        <rect x="3" y="14" width="4" height="7" rx="1.6" fill="currentColor" fillOpacity="0.65" />
        <rect x="10" y="10" width="4" height="11" rx="1.6" fill="currentColor" fillOpacity="0.82" />
        <rect x="17" y="5.5" width="4" height="15.5" rx="1.6" fill="currentColor" />
        {/* upward spark over the tallest bar */}
        <path
          d="M19 2.4l.9 1.8 1.8.9-1.8.9-.9 1.8-.9-1.8-1.8-.9 1.8-.9z"
          fill="#fff"
        />
      </svg>
    </span>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2">
      <LogoMark className="h-9 w-9 transition-transform group-hover:scale-105" />
      <span className="text-lg font-bold tracking-tight text-ink-900">
        Fin<span className="text-brand-600">Lib</span>
      </span>
    </Link>
  );
}
