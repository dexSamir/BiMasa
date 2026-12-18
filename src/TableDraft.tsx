import { createContext, useRef, type ReactNode } from "react";

// Mounted above the arena transition. Unmounting the table drops the draft.
export const TableDraft = createContext<{ current: string } | null>(null);
export function DraftScope({ children }: { children: ReactNode }) {
  const draft = useRef("");
  return <TableDraft.Provider value={draft}>{children}</TableDraft.Provider>;
}
