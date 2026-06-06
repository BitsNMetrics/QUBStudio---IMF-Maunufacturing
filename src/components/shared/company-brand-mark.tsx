"use client";

import { Leaf } from "lucide-react";
import { cn } from "@/lib/utils";

interface CompanyBrandMarkProps {
  name: string;
  tagline?: string;
  logoBase64?: string;
  size?: "sm" | "md" | "lg";
  variant?: "default" | "onDark";
  showTagline?: boolean;
  className?: string;
}

const sizes = {
  sm: { icon: "h-8 w-8", iconInner: "h-4 w-4", name: "text-sm", tag: "text-[10px]" },
  md: { icon: "h-10 w-10", iconInner: "h-5 w-5", name: "text-lg", tag: "text-[11px]" },
  lg: { icon: "h-11 w-11", iconInner: "h-6 w-6", name: "text-lg", tag: "text-xs" },
};

export function CompanyBrandMark({
  name,
  tagline,
  logoBase64,
  size = "md",
  variant = "default",
  showTagline = true,
  className,
}: CompanyBrandMarkProps) {
  const s = sizes[size];
  const onDark = variant === "onDark";

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-xl overflow-hidden",
          s.icon,
          onDark
            ? "bg-white/15 ring-1 ring-white/25 backdrop-blur-md"
            : "bg-primary text-primary-foreground shadow-md shadow-primary/20"
        )}
      >
        {logoBase64 ? (
          <img src={logoBase64} alt="" className="h-full w-full object-contain bg-white p-0.5" />
        ) : (
          <Leaf className={cn(s.iconInner, onDark ? "text-white" : "")} strokeWidth={2.2} />
        )}
      </div>
      <div className="min-w-0">
        <p
          className={cn(
            s.name,
            "font-semibold tracking-tight truncate",
            onDark ? "text-white" : "text-foreground"
          )}
        >
          {name}
        </p>
        {showTagline && tagline && (
          <p
            className={cn(
              s.tag,
              "font-medium uppercase tracking-wider truncate",
              onDark ? "text-violet-200/90" : "text-muted-foreground"
            )}
          >
            {tagline}
          </p>
        )}
      </div>
    </div>
  );
}
