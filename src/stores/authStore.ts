'use client';

import type { User } from '@/types';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthStore {
  user: User | null;
  isAuthenticated: boolean;
  hasHydrated: boolean;
  login: (user: User) => void;
  logout: () => void;
  finishHydration: () => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      hasHydrated: false,
      login: (user) => set({ user, isAuthenticated: true }),
      logout: () => set({ user: null, isAuthenticated: false }),
      finishHydration: () => set({ hasHydrated: true }),
    }),
    {
      name: 'sc-auth',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);

if (typeof window !== 'undefined') {
  const applyHydrationPatch = () => useAuthStore.getState().finishHydration();
  useAuthStore.persist.onFinishHydration(applyHydrationPatch);
  if (useAuthStore.persist.hasHydrated()) {
    applyHydrationPatch();
  }
}