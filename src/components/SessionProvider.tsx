"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Session = {
  name: string | null;
  setName: (name: string | null) => void;
};

const SessionContext = createContext<Session>({ name: null, setName: () => {} });

export function useSession() {
  return useContext(SessionContext);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [name, setNameState] = useState<string | null>(null);

  useEffect(() => {
    setNameState(localStorage.getItem("mcm-name"));
  }, []);

  const setName = (value: string | null) => {
    setNameState(value);
    if (value) localStorage.setItem("mcm-name", value);
    else localStorage.removeItem("mcm-name");
  };

  return (
    <SessionContext.Provider value={{ name, setName }}>
      {children}
    </SessionContext.Provider>
  );
}

export default SessionProvider;
