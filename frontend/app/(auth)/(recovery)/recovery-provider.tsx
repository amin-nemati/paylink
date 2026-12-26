"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type RecoveryRequest = { phoneNumber: string; resendAt: number } & (
  | { kind: "reset" }
  | { kind: "login" }
  | { kind: "signup"; name: string; businessName: string; password: string }
);

const RecoveryContext = createContext<{
  request: RecoveryRequest | null;
  setRequest: (request: RecoveryRequest | null) => void;
} | null>(null);

export function useRecoveryRequest() {
  const context = useContext(RecoveryContext);
  if (!context) throw new Error("The recovery form needs its route layout");
  return context;
}

export default function RecoveryLayout({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<RecoveryRequest | null>(null);
  return (
    <RecoveryContext.Provider value={{ request, setRequest }}>
      {children}
    </RecoveryContext.Provider>
  );
}
