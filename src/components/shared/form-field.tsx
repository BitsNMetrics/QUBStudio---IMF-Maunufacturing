import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FormFieldProps {
  label: string;
  error?: string | null;
  helper?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FormField({ label, error, helper, required, children, className }: FormFieldProps) {
  return (
    <div className={cn("space-y-1", className)}>
      <Label className="text-xs">{label}{required && <span className="text-destructive ml-0.5">*</span>}</Label>
      {children}
      {error && <p className="text-[11px] text-destructive">{error}</p>}
      {!error && helper && <p className="text-[11px] text-muted-foreground">{helper}</p>}
    </div>
  );
}

interface FormSectionProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  columns?: 1 | 2 | 3;
}

export function FormSection({ title, description, children, className, columns = 2 }: FormSectionProps) {
  const gridClass =
    columns === 1 ? "grid-cols-1" : columns === 3 ? "md:grid-cols-3" : "md:grid-cols-2";

  return (
    <div className={cn("space-y-3 rounded-lg border bg-card p-4 shadow-sm", className)}>
      <div>
        <h3 className="text-sm font-medium">{title}</h3>
        {description && <p className="text-[11px] text-muted-foreground mt-0.5">{description}</p>}
      </div>
      <div className={cn("grid gap-3 grid-cols-1", gridClass)}>{children}</div>
    </div>
  );
}
