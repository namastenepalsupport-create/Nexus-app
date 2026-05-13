import { create } from 'zustand'
import { UserProfile } from '@/types'

type AuthView = 'splash' | 'login' | 'register' | 'app'

interface AuthState {
  user: UserProfile | null
  session: any | null
  isAuthenticated: boolean
  isLoading: boolean
  authView: AuthView
  setUser: (user: UserProfile | null) => void
  setSession: (session: any | null) => void
  setLoading: (loading: boolean) => void
  setAuthView: (view: AuthView) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  session: null,
  isAuthenticated: false,
  isLoading: true,
  authView: 'splash',
  setUser: (user) => set({ user, isAuthenticated: !!user }),
  setSession: (session) => set({ session }),
  setLoading: (isLoading) => set({ isLoading }),
  setAuthView: (authView) => set({ authView }),
  logout: () => {
    localStorage.removeItem('nexus_session')
    set({ user: null, session: null, isAuthenticated: false, authView: 'login' })
  },
}))
