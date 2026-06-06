"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { toast } from "sonner";

interface DataRefreshContextValue {
  tick: number;
  refresh: () => void;
}

const DataRefreshContext = createContext<DataRefreshContextValue | null>(null);

export { DataRefreshContext };

export function DataRefreshProvider({ children }: { children: React.ReactNode }) {
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => {
    setTick((t) => t + 1);
    toast.success("Data refreshed");
  }, []);

  return (
    <DataRefreshContext.Provider value={{ tick, refresh }}>
      {children}
    </DataRefreshContext.Provider>
  );
}

export function useDataRefresh() {
  const ctx = useContext(DataRefreshContext);
  if (!ctx) {
    throw new Error("useDataRefresh must be used within DataRefreshProvider");
  }
  return ctx;
}
