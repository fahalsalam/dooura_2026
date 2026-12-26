import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';

interface UnsavedChangesContextValue {
  /** Register a predicate that returns true while the current screen has unsaved edits. Pass null to clear. */
  registerGuard: (fn: (() => boolean) | null) => void;
  /** Run `proceed` immediately, or — if there are unsaved edits — ask to discard first. */
  attemptNavigation: (proceed: () => void) => void;
}

const noop = () => {};
const UnsavedChangesContext = createContext<UnsavedChangesContextValue>({
  registerGuard: noop,
  attemptNavigation: (proceed) => proceed(),
});

export function useUnsavedChanges(): UnsavedChangesContextValue {
  return useContext(UnsavedChangesContext);
}

/**
 * App-wide "unsaved changes" guard. A screen (e.g. the create/edit project page)
 * registers a dirty-predicate; any navigation routed through `attemptNavigation`
 * (the sidebar menu, in-app links) then asks to discard before leaving.
 *
 * This works with the app's declarative router (which has no built-in useBlocker)
 * by gating navigation at the call site rather than at the history layer.
 */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const guardRef = useRef<(() => boolean) | null>(null);
  const pendingRef = useRef<(() => void) | null>(null);
  const [open, setOpen] = useState(false);

  const registerGuard = useCallback((fn: (() => boolean) | null) => {
    guardRef.current = fn;
  }, []);

  const attemptNavigation = useCallback((proceed: () => void) => {
    if (guardRef.current && guardRef.current()) {
      pendingRef.current = proceed;
      setOpen(true);
    } else {
      proceed();
    }
  }, []);

  const handleConfirm = useCallback(() => {
    setOpen(false);
    const proceed = pendingRef.current;
    pendingRef.current = null;
    // Clear the guard so the confirmed navigation isn't blocked again.
    guardRef.current = null;
    proceed?.();
  }, []);

  return (
    <UnsavedChangesContext.Provider value={{ registerGuard, attemptNavigation }}>
      {children}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Discard changes?"
        description="You have unsaved changes on this page. Leave now and they will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onConfirm={handleConfirm}
      />
    </UnsavedChangesContext.Provider>
  );
}
