import { cn } from "cn";
import { FIGURES } from "@/lib/card/figures";

/** The film leader that Wrapped opens with, in small: two lines, a ring, and a hand that goes round as it counts down to the year. */
export function YearDisc({ year, className }: { year: number; className?: string }) {
  const figures = String(year).slice(2);
  return (
    <span aria-hidden className={cn("leader relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-full text-(--on-cta)", className)}>
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" className="absolute inset-0 size-full">
        <path d="M24 0v48M0 24h48" strokeWidth="1" opacity="0.28" />
        <circle cx="24" cy="24" r="19.5" strokeWidth="1.25" opacity="0.45" />
        {/* The dark lines stop short of the figures. */}
        {[6.5, 2.75].map((width, i) => (
          <g key={width} stroke={i ? "currentColor" : "var(--tint)"} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
            {[...figures].map((figure, n) => (
              <path key={n} d={FIGURES[figure].line} transform={`translate(${n ? 26 : 12.2} 15.25) scale(0.163 0.175)`} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        ))}
      </svg>
    </span>
  );
}
