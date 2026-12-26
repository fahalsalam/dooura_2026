import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Id of the place in the top bar where a screen can put its title. */
export const HEADER_TITLE_SLOT = "app-header-title";

/** Shows a screen's title in the top bar (from tablet width up) instead of inside the page. */
export function HeaderTitle({ title, description }: { title: string; description?: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById(HEADER_TITLE_SLOT)), []);
  if (!slot) return null;
  return createPortal(
    <div className="min-w-0 leading-tight">
      <h1 className="truncate text-base font-semibold">{title}</h1>
      {description && <p className="truncate text-xs text-muted-foreground">{description}</p>}
    </div>,
    slot
  );
}
