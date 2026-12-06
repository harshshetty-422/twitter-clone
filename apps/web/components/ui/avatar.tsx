"use client";

import { useState, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const sizes = {
  sm: "size-8 text-xs",
  default: "size-10 text-sm",
  lg: "size-12 text-base",
} as const;

export type AvatarSize = keyof typeof sizes;

export interface AvatarProps
  extends Omit<
    HTMLAttributes<HTMLSpanElement>,
    "aria-label" | "children" | "role"
  > {
  name: string;
  src?: string;
  alt?: string;
  initials?: string;
  size?: AvatarSize;
}

export function Avatar(props: AvatarProps) {
  return <AvatarView key={props.src ?? ""} {...props} />;
}

function AvatarView({
  className,
  name,
  src,
  alt,
  initials,
  size = "default",
  ...props
}: AvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const label = alt?.trim() || name.trim() || "Profile";
  const fallbackInitials =
    initials?.trim() ||
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() ||
    "?";
  const showImage = Boolean(src) && !imageFailed;

  return (
    <span
      aria-label={label}
      data-size={size}
      data-slot="avatar"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-medium text-muted-foreground select-none",
        sizes[size],
        className,
      )}
      role="img"
      {...props}
    >
      {showImage && (
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover"
          onError={() => setImageFailed(true)}
          src={src}
        />
      )}
      {!showImage && (
        <span aria-hidden="true" className="leading-none">
          {fallbackInitials}
        </span>
      )}
    </span>
  );
}
