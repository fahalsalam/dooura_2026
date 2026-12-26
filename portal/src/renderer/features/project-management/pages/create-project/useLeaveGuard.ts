import { useCallback, useEffect, useRef } from "react";
import { useUnsavedChanges } from "@/contexts/UnsavedChangesContext";

/** Asks before unsaved changes are lost. The returned function goes on without asking, after a save. */
export function useLeaveGuard(changed: boolean) {
  const { registerGuard, attemptNavigation } = useUnsavedChanges();
  const asks = useRef(changed);
  asks.current = changed;

  useEffect(() => {
    registerGuard(() => asks.current);
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (asks.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      registerGuard(null);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [registerGuard]);

  const release = useCallback(() => registerGuard(null), [registerGuard]);
  return { leave: attemptNavigation, release };
}
