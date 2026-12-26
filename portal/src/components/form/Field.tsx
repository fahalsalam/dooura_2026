import { useId, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface ControlProps {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

/** Label above, then the control, then a hint or what is wrong with it. */
export function Field({
  label,
  required,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-muted-foreground"> (required)</span>}
      </Label>
      {children({ id, ...(error ? { "aria-invalid": true as const } : {}), ...(note ? { "aria-describedby": `${id}-note` } : {}) })}
      {note && (
        <p id={`${id}-note`} role={error ? "alert" : undefined} className={cn("text-sm", error ? "text-destructive" : "text-muted-foreground")}>
          {note}
        </p>
      )}
    </div>
  );
}

/** Moves to the first field with a problem, after the messages are on screen. */
export function focusFirstError(root: HTMLElement | null) {
  requestAnimationFrame(() => {
    const control = root?.querySelector<HTMLElement>('[aria-invalid="true"]');
    control?.scrollIntoView({ block: "center" });
    control?.focus({ preventScroll: true });
  });
}
