import { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center rounded-lg border bg-card shadow-sm">
      <div className="mb-3 rounded-full bg-muted p-2.5">
        <Icon className="h-5 w-5 text-muted-foreground" />
      </div>
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="mt-0.5 max-w-sm text-[11px] text-muted-foreground">{description}</p>
      {actionLabel && onAction && (
        <Button size="sm" className="mt-3 h-7" onClick={onAction}>{actionLabel}</Button>
      )}
    </div>
  );
}
