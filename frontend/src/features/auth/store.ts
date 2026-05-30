import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Role, User } from '@/types/api';
import { api } from '@/lib/api';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  setAuth: (user: User, accessToken: string, refreshToken: string) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  setUser: (user: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      setAuth: (user, accessToken, refreshToken) => set({ user, accessToken, refreshToken }),
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      setUser: (user) => set({ user }),
      logout: () => {
        const { accessToken, refreshToken } = get();
        if (accessToken) {
          void api.post('/auth/logout', { refreshToken }).catch(() => undefined);
        }
        set({ user: null, accessToken: null, refreshToken: null });
      },
    }),
    {
      name: 'autoservice-auth',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    },
  ),
);

export function useIsAuthenticated(): boolean {
  return useAuthStore((s) => !!s.accessToken);
}

export function useIsAdmin(): boolean {
  return useAuthStore((s) => s.user?.role === 'ADMIN');
}

export function useIsOperator(): boolean {
  return useAuthStore((s) => s.user?.role === 'OPERATOR');
}

export function useIsStaff(): boolean {
  const role = useAuthStore((s) => s.user?.role);
  return role === 'ADMIN' || role === 'OPERATOR' || role === 'SERVICE';
}

export function useStaffRole(): Role | null {
  const role = useAuthStore((s) => s.user?.role);
  if (role === 'ADMIN' || role === 'OPERATOR' || role === 'SERVICE') return role;
  return null;
}
