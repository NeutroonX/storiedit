import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "glass h-12 w-full min-w-0 rounded-full px-5 text-base outline-none placeholder:text-quiet disabled:pointer-events-none disabled:opacity-50",
        "focus-visible:outline-2 focus-visible:outline-foreground aria-invalid:outline-2 aria-invalid:outline-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }
