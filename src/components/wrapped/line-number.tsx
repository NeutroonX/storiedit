import { FIGURES } from "@/lib/card/figures";

/** How far the figures are stretched upwards, as they are when they walk. */
const TALL = 1.35;

/** A number in the figures that walk through Wrapped, standing still. `size` is the width of a figure and a half, in pixels. */
export function LineNumber({ n, size, className }: { n: number; size: number; className?: string }) {
  const figures = [...String(n)];
  const [step, edge] = [size * 0.82, size * 0.07];
  return (
    <svg aria-hidden width={step * figures.length - size * 0.22 + edge * 2} height={size * TALL + edge * 2} fill="none" stroke="currentColor" strokeWidth={size * 0.12} strokeLinecap="round" strokeLinejoin="round" className={className}>
      {figures.map((figure, i) => (
        <path key={i} d={FIGURES[figure].line} vectorEffect="non-scaling-stroke" transform={`translate(${edge + i * step} ${edge}) scale(${size / 100} ${(size * TALL) / 100})`} />
      ))}
    </svg>
  );
}
