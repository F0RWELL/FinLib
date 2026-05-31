import type { Usefulness } from "@/types/finance";

export interface UsefulnessOption {
  id: Usefulness;
  label: string;
  emoji: string;
  /** Background + text classes for the chip when selected. */
  active: string;
  /** Dot color for legends. */
  color: string;
}

export const USEFULNESS_OPTIONS: UsefulnessOption[] = [
  {
    id: "essential",
    label: "Необходимо",
    emoji: "✅",
    active: "bg-zone-greenbg text-zone-green border-zone-green",
    color: "#16a34a",
  },
  {
    id: "useful",
    label: "Полезно",
    emoji: "👍",
    active: "bg-brand-50 text-brand-700 border-brand-400",
    color: "#3478f6",
  },
  {
    id: "avoidable",
    label: "Можно обойтись",
    emoji: "🤔",
    active: "bg-zone-yellowbg text-zone-yellow border-zone-yellow",
    color: "#d97706",
  },
  {
    id: "regret",
    label: "Зря потратил",
    emoji: "😕",
    active: "bg-zone-redbg text-zone-red border-zone-red",
    color: "#dc2626",
  },
];

const BY_ID = USEFULNESS_OPTIONS.reduce(
  (acc, o) => {
    acc[o.id] = o;
    return acc;
  },
  {} as Record<Usefulness, UsefulnessOption>
);

export function getUsefulness(id: Usefulness): UsefulnessOption {
  return BY_ID[id];
}
