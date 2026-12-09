import type { ComponentPropsWithRef } from "react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-hover",
  secondary:
    "bg-secondary text-secondary-foreground hover:bg-interaction-hover active:bg-interaction-active",
  outline:
    "border border-input bg-background text-foreground hover:bg-interaction-hover active:bg-interaction-active",
  ghost:
    "text-foreground hover:bg-interaction-hover active:bg-interaction-active",
  destructive:
    "bg-destructive text-destructive-foreground hover:bg-destructive-hover active:bg-destructive-hover",
} as const;

const sizes = {
  sm: "h-9 px-4 text-sm",
  default: "h-10 px-5 text-sm",
  lg: "h-11 px-6 text-base",
  icon: "size-11 p-0",
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function buttonVariants({
  variant = "primary",
  size = "default",
  loading = false,
  className,
}: Pick<ButtonProps, "variant" | "size" | "loading" | "className"> = {}) {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-pill font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
    variants[variant],
    sizes[size],
    loading && "aria-busy:disabled:opacity-90",
    className,
  );
}

export function Button({
  className,
  variant = "primary",
  size = "default",
  loading = false,
  disabled,
  children,
  type = "button",
  "aria-busy": ariaBusy,
  ...props
}: ButtonProps) {
  return (
    <button
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonVariants({ variant, size, loading, className })}
      disabled={disabled || loading}
      type={type}
      aria-busy={loading ? true : ariaBusy}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
        />
      )}
      {children}
    </button>
  );
}
