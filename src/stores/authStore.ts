"use client";

import { create } from "zustand";
import type { Session } from "@/types";
import * as authService from "@/lib/auth/authService";

interface AuthState {
  session: Session | null;
  isLoading: boolean;
  isInitialized: boolean;
  initialize: () => void;
  login: (email: string, password: string) => boolean;
  signup: (name: string, email: string, password: string) => boolean;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  isLoading: false,
  isInitialized: false,

  initialize: () => {
    const session = authService.getSession();
    set({ session, isInitialized: true });
  },

  login: (email, password) => {
    set({ isLoading: true });
    const session = authService.login(email, password);
    set({ session, isLoading: false });
    return !!session;
  },

  signup: (name, email, password) => {
    set({ isLoading: true });
    const session = authService.signup(name, email, password);
    set({ session, isLoading: false });
    return !!session;
  },

  logout: () => {
    authService.logout();
    set({ session: null });
  },
}));
