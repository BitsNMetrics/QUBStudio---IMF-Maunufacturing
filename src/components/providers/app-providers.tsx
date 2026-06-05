"use client";

import { useEffect } from "react";
import { Toaster } from "sonner";
import { useAuthStore } from "@/stores/authStore";
import { initializeData } from "@/lib/repositories";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const initialize = useAuthStore((s) => s.initialize);

  useEffect(() => {
    initializeData();
    initialize();

    const theme = localStorage.getItem("tanay_agro_theme");
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    }
  }, [initialize]);

  return (
    <>
      {children}
      <Toaster position="top-right" richColors closeButton />
    </>
  );
}
