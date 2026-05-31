"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Sparkles, ArrowRight, Hand } from "lucide-react";

/** A single element to spotlight, with its own corner radius. */
export interface TourTarget {
  ref: React.RefObject<HTMLElement | null>;
  /** Highlight corner radius in px. Big number = round (for circular buttons). */
  radius?: number;
}

/** One stop on the guided tour: which controls to spotlight + what to say.
 *  The first target is the "primary" one and decides where the tooltip sits. */
export interface TourStep {
  targets: TourTarget[];
  title: string;
  body: string;
  /** Runs when the step opens — e.g. switch the active tab so the target is
   *  on screen before we measure and highlight it. */
  onEnter?: () => void;
}

interface Measured {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
}

const PAD = 8;
/** Shared timing so the highlight and the tooltip fade together, never jarringly.
 *  FADE = cross-fade length; SETTLE = grace period after a tab switch so the new
 *  control is laid out before we measure and reveal it. */
const FADE = 300;
const SETTLE = 150;

/**
 * First-run onboarding: a short welcome screen, then a spotlight tour that
 * dims the app with a soft, feathered mask and makes the key controls glow.
 *
 * Steps don't glide into each other — that read as "topорно". Instead each
 * transition is a synchronized cross-fade: the current spotlight + tooltip fade
 * out together, the underlying screen quietly switches tab while fully dimmed,
 * then the next spotlight + tooltip fade in at their measured spot. One shared
 * timing (FADE) keeps the highlight and the text perfectly in step.
 */
export function Onboarding({
  steps,
  onFinish,
}: {
  steps: TourStep[];
  onFinish: () => void;
}) {
  const [phase, setPhase] = useState<"welcome" | "tour">("welcome");
  const [i, setI] = useState(0);
  const [boxes, setBoxes] = useState<Measured[]>([]);
  const [frameH, setFrameH] = useState(0);
  // Drives the cross-fade: false = hidden (mid-transition), true = revealed.
  const [shown, setShown] = useState(false);
  // Guards re-entrancy so a fast double-tap on "Далее" can't desync the fade.
  const busyRef = useRef(false);

  const step = steps[i];
  const last = i === steps.length - 1;

  // Measure every target of the step relative to the phone frame's *inner*
  // box. We subtract the frame's border (clientLeft/clientTop) because the
  // overlay is positioned inside the border — on desktop the device has a 10px
  // bezel, on mobile there's none, so this keeps both perfectly aligned.
  const measure = useCallback(() => {
    const frame = step?.targets[0]?.ref.current?.closest(
      ".app-canvas"
    ) as HTMLElement | null;
    if (!frame) {
      setBoxes([]);
      return;
    }
    const fr = frame.getBoundingClientRect();
    const ox = fr.left + frame.clientLeft;
    const oy = fr.top + frame.clientTop;
    setFrameH(frame.clientHeight);
    const next: Measured[] = [];
    for (const t of step!.targets) {
      const el = t.ref.current;
      if (!el) continue;
      const r = el.getBoundingClientRect();
      next.push({
        top: r.top - oy,
        left: r.left - ox,
        width: r.width,
        height: r.height,
        radius: t.radius ?? 16,
      });
    }
    setBoxes(next);
  }, [step]);

  // Per-step lifecycle: hide → nudge the screen (tab switch) → wait for layout →
  // measure → reveal. Because we measure while hidden and only then flip `shown`,
  // the spotlight never slides between positions — it simply fades in where it
  // belongs. Re-measures on resize without disturbing the fade.
  useLayoutEffect(() => {
    if (phase !== "tour" || !step) return;
    setShown(false);
    step.onEnter?.();
    const t = window.setTimeout(() => {
      measure();
      // Two frames so the freshly-measured (still invisible) boxes are committed
      // at their new spot before we start fading them in.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => setShown(true))
      );
    }, SETTLE);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", measure);
    };
  }, [phase, i, step, measure]);

  // ---- Welcome ----------------------------------------------------------
  if (phase === "welcome") {
    return (
      <div className="absolute inset-0 z-[60] flex animate-fade-in flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-brand-600 to-brand-800 px-8 text-center text-white">
        {/* soft floating glow accents */}
        <span className="pointer-events-none absolute -top-10 -right-8 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
        <span className="pointer-events-none absolute bottom-0 -left-10 h-48 w-48 rounded-full bg-brand-400/30 blur-2xl" />

        <span className="grid h-16 w-16 animate-pop place-items-center rounded-3xl bg-white/15 ring-1 ring-white/25">
          <Sparkles className="h-8 w-8" />
        </span>
        <h2 className="mt-5 text-2xl font-bold">Добро пожаловать в FinLib</h2>
        <p className="mt-2 max-w-[17rem] text-sm leading-relaxed text-white/85">
          Учёт денег без занудства: записывайте траты голосом, фото чека или
          вручную, а ИИ подскажет, где можно сэкономить. Покажем за минуту.
        </p>
        <button
          onClick={() => {
            setI(0);
            setPhase("tour");
          }}
          className="mt-7 inline-flex w-full max-w-[17rem] items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-brand-700 shadow-lg transition active:scale-95"
        >
          Давайте начнём
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          onClick={onFinish}
          className="mt-3 text-sm font-medium text-white/75 transition hover:text-white"
        >
          Пропустить
        </button>
      </div>
    );
  }

  // ---- Tour -------------------------------------------------------------
  const primary = boxes[0] ?? null;
  // Place the tooltip on the opposite half from the primary target so it never
  // covers what we're pointing at.
  const tooltipBelow = primary
    ? primary.top + primary.height / 2 < frameH * 0.5
    : true;

  // Advance: fade the current step out fully, then swap (or finish). The next
  // step's effect handles the fade-in, so out and in share the same FADE clock.
  const next = () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setShown(false);
    window.setTimeout(() => {
      busyRef.current = false;
      if (last) onFinish();
      else setI((n) => n + 1);
    }, FADE);
  };

  return (
    <div className="absolute inset-0 z-[60] animate-fade-in">
      {/* Feathered dim: an SVG mask punches soft-edged holes around each target.
          The holes don't move between steps — they fade open/closed via
          fill-opacity, in lockstep with the glow and tooltip. */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full">
        <defs>
          <filter id="ob-feather" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <mask id="ob-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {boxes.map((b, idx) => (
              <rect
                key={idx}
                x={b.left - PAD}
                y={b.top - PAD}
                width={b.width + PAD * 2}
                height={b.height + PAD * 2}
                rx={b.radius}
                ry={b.radius}
                fill="black"
                filter="url(#ob-feather)"
                style={{
                  fillOpacity: shown ? 1 : 0,
                  transition: `fill-opacity ${FADE}ms ease`,
                }}
              />
            ))}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(15,23,42,0.78)"
          mask="url(#ob-mask)"
        />
      </svg>

      {/* Diffused glow: a soft white ring + blue halo that gently breathes.
          Fades in/out with the step — no sliding between positions. */}
      {boxes.map((b, idx) => (
        <div
          key={idx}
          className="ob-glow pointer-events-none absolute"
          style={{
            top: b.top - PAD,
            left: b.left - PAD,
            width: b.width + PAD * 2,
            height: b.height + PAD * 2,
            borderRadius: b.radius,
            opacity: shown ? 1 : 0,
            transition: `opacity ${FADE}ms ease`,
          }}
        />
      ))}

      {/* Tooltip card — fades and lifts gently in time with the spotlight. */}
      <div
        className="absolute inset-x-5"
        style={
          tooltipBelow
            ? { top: (primary ? primary.top + primary.height : frameH * 0.5) + PAD + 14 }
            : { bottom: frameH - (primary ? primary.top : frameH * 0.5) + PAD + 14 }
        }
      >
        <div
          className="rounded-2xl bg-white p-4 shadow-2xl"
          style={{
            opacity: shown ? 1 : 0,
            transform: shown ? "translateY(0)" : "translateY(6px)",
            transition: `opacity ${FADE}ms ease, transform ${FADE}ms ease`,
          }}
        >
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-50 text-brand-600">
              <Hand className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold text-ink-900">{step?.title}</span>
            <span className="ml-auto text-xs font-medium text-ink-400">
              {i + 1} / {steps.length}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-600">
            {step?.body}
          </p>
          <div className="mt-4 flex items-center justify-between">
            <button
              onClick={onFinish}
              className="text-xs font-medium text-ink-400 transition hover:text-ink-600"
            >
              Пропустить
            </button>
            <button
              onClick={next}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-soft transition active:scale-95"
            >
              {last ? "Понятно" : "Далее"}
              {!last && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
