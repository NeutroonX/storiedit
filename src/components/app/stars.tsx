import { cn } from "cn";
import { Star } from "lucide-react";
import { useT } from "@/hooks/use-t";
import { formatRating } from "@/lib/card/templates/parts";

export function Stars({ rating, className }: { rating: number | null; className?: string }) {
  const t = useT();
  if (rating === null) return null;
  return (
    <span role="img" aria-label={t("{rating} out of 5", { rating: formatRating(rating) })} className={cn("flex gap-0.5 text-tint", className)}>
      {[1, 2, 3, 4, 5].map((place) => (
        <span key={place} className="relative">
          <Star aria-hidden className="size-5 opacity-40" />
          {rating >= place - 0.5 && (
            <span className={cn("absolute inset-y-0 left-0 overflow-hidden", rating >= place ? "w-full" : "w-1/2")}>
              <Star aria-hidden className="size-5" fill="currentColor" />
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
