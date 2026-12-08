import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-secondary text-foreground",
        secondary: "border-transparent bg-secondary text-muted-foreground",
        outline: "border-border bg-card text-foreground",
        success: "border-emerald-200/80 bg-[#e8f6ee] text-[#0f6b43]",
        warning: "border-amber-200/80 bg-[#fef4e4] text-[#9a5a08]",
        danger: "border-red-200/80 bg-[#feece8] text-[#b42d19]",
        info: "border-sky-200/80 bg-[#eef5fb] text-[#174e78]",
        violet: "border-border bg-secondary text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
