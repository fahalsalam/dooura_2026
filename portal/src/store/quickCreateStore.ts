import { create } from "zustand";

export type QuickCreateKind = "task" | "meeting" | "user";

interface QuickCreateState {
  kind: QuickCreateKind | null;
  open: (kind: QuickCreateKind) => void;
  close: () => void;
}

/** Lets any screen open the create dialogs that the top bar hosts. */
export const useQuickCreate = create<QuickCreateState>((set) => ({
  kind: null,
  open: (kind) => set({ kind }),
  close: () => set({ kind: null }),
}));
