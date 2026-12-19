import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { currentUser, logout, type User } from "./cognito";

interface Auth { user: User | null; loading: boolean; refresh: () => Promise<void>; signOut: () => Promise<void> }
const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();

  const refresh = useCallback(async () => {
    setUser(await currentUser());
    setLoading(false);
  }, []);
  const signOut = useCallback(async () => {
    try { await logout(); } finally {
      qc.clear(); // never leave one person's private data for the next person on this device
      sessionStorage.clear();
      setUser(null);
    }
  }, [qc]);
  useEffect(() => { void refresh(); }, [refresh]);

  const value = useMemo(() => ({ user, loading, refresh, signOut }), [user, loading, refresh, signOut]);
  return <Ctx value={value}>{children}</Ctx>;
}

export function useAuth(): Auth {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}

// Remember where someone was going (for example an invitation link) while they register, confirm and log in.
const KEY = "santashift.next";
export const rememberNext = (path: string) => sessionStorage.setItem(KEY, path);
export function peekNext(): string | null {
  const next = sessionStorage.getItem(KEY);
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null; // only pages inside this app
}
export const forgetNext = () => sessionStorage.removeItem(KEY);
