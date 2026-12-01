import { Leaf } from "lucide-react";

/** Compact badge for a stay's 0–100 sustainability score. */
export function EcoScore({ score, size = "sm" }: { score: number; size?: "sm" | "lg" }) {
  if (size === "lg") {
    const circumference = 2 * Math.PI * 26;
    return (
      <div className="relative grid size-20 shrink-0 place-items-center" role="img" aria-label={`Eco score ${score} out of 100`}>
        <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
          <circle cx="32" cy="32" r="26" fill="none" stroke="var(--color-mint)" strokeWidth="7" />
          <circle
            cx="32"
            cy="32"
            r="26"
            fill="none"
            stroke="var(--color-moss)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={`${(score / 100) * circumference} ${circumference}`}
          />
        </svg>
        <span className="font-display text-2xl font-semibold text-forest">{score}</span>
      </div>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-xs font-semibold text-forest"
      title="Eco score out of 100, based on the stay's verified sustainability features"
    >
      <Leaf className="size-3.5" aria-hidden />
      {score}
    </span>
  );
}
