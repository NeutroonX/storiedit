import { cn } from "cn";

/** One of several filters. The chosen one takes the theme's light. */
export function Chip({ active, children, ...props }: { active: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-pressed={active}
      {...props}
      className={cn("h-11 shrink-0 rounded-full px-5 text-sm font-semibold whitespace-nowrap transition-colors duration-200", active ? "chosen" : "glass text-quiet hover:text-foreground")}
    >
      {children}
    </button>
  );
}

/** A fact in an outlined pill. */
export const Fact = ({ children }: { children: React.ReactNode }) => <li className="glass rounded-full px-3.5 py-1.5 text-sm font-medium">{children}</li>;
