import { create } from 'zustand'
import { AppPage } from '@/types'

interface AppState {
  currentPage: AppPage
  selectedPostId: string | null
  selectedUserId: string | null
  navigateTo: (page: AppPage, data?: { postId?: string; userId?: string }) => void
  showAuth: boolean
  authMode: 'login' | 'register' | 'forgot'
  setShowAuth: (show: boolean, mode?: 'login' | 'register' | 'forgot') => void
}

export const useAppStore = create<AppState>((set) => ({
  currentPage: 'home',
  selectedPostId: null,
  selectedUserId: null,
  navigateTo: (page, data) => set({ 
    currentPage: page, 
    selectedPostId: data?.postId || null,
    selectedUserId: data?.userId || null,
  }),
  showAuth: false,
  authMode: 'login',
  setShowAuth: (show, mode = 'login') => set({ showAuth: show, authMode: mode }),
}))
