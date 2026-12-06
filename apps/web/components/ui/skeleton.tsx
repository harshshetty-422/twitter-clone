import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type SkeletonProps = HTMLAttributes<HTMLDivElement>;

export function Skeleton({
  className,
  "aria-hidden": ariaHidden,
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden={ariaHidden ?? true}
      data-slot="skeleton"
      className={cn(
        "motion-safe:animate-skeleton-pulse rounded-md bg-skeleton",
        className,
      )}
      {...props}
    />
  );
}
