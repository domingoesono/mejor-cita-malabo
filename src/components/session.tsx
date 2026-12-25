"use client";

import { createContext, useContext, ReactNode } from "react";

const SessionContext = createContext<any>({
  user: null,
  session: null,
  profile: null,
  loading: false,
});

export function SessionProvider({ children }: { children: ReactNode }) {
  return (
    <SessionContext.Provider
      value={{ user: null, session: null, profile: null, loading: false }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  return useContext(SessionContext);
}

export default SessionProvider;
