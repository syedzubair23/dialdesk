"use client";
import { createContext, useContext, type ReactNode } from "react";

const ReceiptsEnabled = createContext(false);

/** Set once in the app layout from the server: whether receipt uploads are configured for this admin. */
export function ReceiptsProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <ReceiptsEnabled value={enabled}>{children}</ReceiptsEnabled>;
}

export const useReceiptsEnabled = () => useContext(ReceiptsEnabled);
