"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LoginResponse } from "./api";

type AuthState = {
  session: LoginResponse | null;
  setSession: (session: LoginResponse | null) => void;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      session: null,
      setSession: (session) => set({ session }),
    }),
    {
      name: "campusos-auth",
      partialize: (state) => ({
        session: state.session,
      }),
    }
  )
);
