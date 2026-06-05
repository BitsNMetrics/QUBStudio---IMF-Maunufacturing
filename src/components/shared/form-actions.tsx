import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FormActionsProps {
  onCancel?: () => void;
  onSave?: () => void;
  cancelLabel?: string;
  saveLabel?: string;
  saving?: boolean;
  children?: React.ReactNode;
  className?: string;
}

export function FormActions({
  onCancel,
  onSave,
  cancelLabel = "Cancel",
  saveLabel = "Save",
  saving,
  children,
  className,
}: FormActionsProps) {
  return (
    <div
      className={cn(
        "page-strip sticky bottom-2 z-10 mt-4 flex items-center justify-end gap-2 py-2",
        className
      )}
    >
      {children}
      {onCancel && (
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          {cancelLabel}
        </Button>
      )}
      {onSave && (
        <Button type="button" size="sm" onClick={onSave} disabled={saving}>
          {saving ? "Saving..." : saveLabel}
        </Button>
      )}
    </div>
  );
}
