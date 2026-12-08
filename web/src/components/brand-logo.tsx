import { type SVGProps } from "react";

import { cn } from "@/lib/utils";

type BrandMarkProps = Omit<SVGProps<SVGSVGElement>, "viewBox"> & {
  interactive?: boolean;
};

/**
 * 颜AI Brand Mark — 方案 A「落朱 Y · 笔势单标」
 * Sumi Carbon Black squircle, architectural geometric Y stroke, and floating Cinnabar pigment drop.
 */
export function BrandMark({ className, interactive = false, ...props }: BrandMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0 select-none", className)}
      {...props}
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="10"
        className={cn(
          "fill-[var(--primary,#141413)]",
          interactive && "transition-colors duration-150 group-hover:fill-[var(--primary-hover,#2c2c29)]",
        )}
      />
      <path
        d="M10.4 10.2H14.5C15.3 10.2 16 10.6 16.4 11.2L21.7 18.6C22 19.1 22.2 19.6 22.2 20.2V28.7C22.2 29.5 21.5 30.2 20.7 30.2H18.5C17.7 30.2 17 29.5 17 28.7V21.7C17 21.1 16.8 20.5 16.4 20L9.9 11.9C9.3 11.1 9.6 10.2 10.4 10.2Z"
        className="fill-[var(--primary-foreground,#ffffff)]"
      />
      <circle cx="27.1" cy="13.8" r="3.75" className="fill-[var(--yan-cinnabar,#d9462f)]" />
    </svg>
  );
}

type BrandLogoSize = "sm" | "md" | "lg";

const sizeStyles: Record<BrandLogoSize, { gap: string; mark: string; text: string }> = {
  sm: {
    gap: "gap-2.5",
    mark: "size-8",
    text: "text-[15px]",
  },
  md: {
    gap: "gap-2.5",
    mark: "size-9",
    text: "text-base",
  },
  lg: {
    gap: "gap-3",
    mark: "size-11",
    text: "text-lg",
  },
};

type BrandLogoProps = {
  size?: BrandLogoSize;
  showWordmark?: boolean;
  interactive?: boolean;
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
};

export function BrandLogo({
  size = "sm",
  showWordmark = true,
  interactive = false,
  className,
  markClassName,
  wordmarkClassName,
}: BrandLogoProps) {
  const styles = sizeStyles[size];

  return (
    <span className={cn("inline-flex shrink-0 items-center whitespace-nowrap", styles.gap, className)}>
      <BrandMark
        interactive={interactive}
        className={cn(styles.mark, markClassName)}
        aria-hidden={showWordmark ? true : undefined}
        aria-label={showWordmark ? undefined : "颜AI"}
      />
      {showWordmark ? (
        <span className={cn("font-semibold tracking-tight text-foreground", styles.text, wordmarkClassName)}>
          颜AI
        </span>
      ) : null}
    </span>
  );
}
