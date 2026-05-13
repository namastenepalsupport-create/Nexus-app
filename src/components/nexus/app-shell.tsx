'use client'

import React, { useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '@/stores/app-store'
import { useAuthStore } from '@/stores/auth-store'
import { HomeIcon, ReelsIcon, UploadIcon, HeartIcon, SearchIcon, NexusLogo, MessageIcon } from './nexus-icons'
import { HomeFeed } from './home-feed'
import { ReelsScreen } from './reels-screen'
import { UploadScreen } from './upload-screen'
import { NotificationsScreen } from './notifications-screen'
import { ProfileScreen } from './profile-screen'
import { SearchScreen } from './search-screen'
import { MessagesScreen } from './messages-screen'
import { SettingsScreen } from './settings-screen'
import { AdminDashboard } from './admin-dashboard'
import { AuthModal } from './auth-modal'

const navItems = [
  { id: 'home' as const, icon: HomeIcon, label: 'Home' },
  { id: 'search' as const, icon: SearchIcon, label: 'Search' },
  { id: 'upload' as const, icon: UploadIcon, label: 'Upload' },
  { id: 'reels' as const, icon: ReelsIcon, label: 'Reels' },
  { id: 'notifications' as const, icon: HeartIcon, label: 'Alerts' },
]

export function AppShell() {
  const { currentPage, navigateTo } = useAppStore()
  const { user, isAuthenticated, setUser, setSession, setLoading } = useAuthStore()

  // Initialize auth from localStorage
  useEffect(() => {
    const initAuth = async () => {
      try {
        const sessionStr = localStorage.getItem('nexus_session')
        if (sessionStr) {
          const session = JSON.parse(sessionStr)
          if (session?.access_token) {
            const res = await fetch('/api/auth/session', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ access_token: session.access_token }),
            })
            const data = await res.json()
            if (res.ok && data.profile) {
              setUser(data.profile)
              setSession(session)
            } else {
              localStorage.removeItem('nexus_session')
            }
          }
        }
      } catch (err) {
        console.error('Auth init error:', err)
        localStorage.removeItem('nexus_session')
      } finally {
        setLoading(false)
      }
    }
    initAuth()
  }, [setUser, setSession, setLoading])

  const renderPage = () => {
    switch (currentPage) {
      case 'home': return <HomeFeed />
      case 'search': return <SearchScreen />
      case 'upload': return isAuthenticated ? <UploadScreen /> : <HomeFeed />
      case 'reels': return <ReelsScreen />
      case 'notifications': return isAuthenticated ? <NotificationsScreen /> : <HomeFeed />
      case 'profile': return <ProfileScreen />
      case 'user-profile': return <ProfileScreen />
      case 'messages': return isAuthenticated ? <MessagesScreen /> : <HomeFeed />
      case 'settings': return isAuthenticated ? <SettingsScreen /> : <HomeFeed />
      case 'admin': return <AdminDashboard />
      default: return <HomeFeed />
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-white max-w-lg mx-auto relative shadow-xl shadow-neutral-200/50">
      {/* Top Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-neutral-100">
        <div className="flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigateTo('home')}>
            <NexusLogo className="w-8 h-8" />
            <span className="text-xl font-bold tracking-tight">Nexus</span>
          </div>
          <div className="flex items-center gap-4">
            {isAuthenticated && (
              <>
                <button onClick={() => navigateTo('notifications')} className="relative p-1 hover:opacity-60 transition-opacity">
                  <HeartIcon className="w-5 h-5" />
                </button>
                <button onClick={() => navigateTo('messages')} className="relative p-1 hover:opacity-60 transition-opacity">
                  <MessageIcon className="w-5 h-5" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Navigation */}
      <nav className="sticky bottom-0 z-50 bg-white/80 backdrop-blur-xl border-t border-neutral-100">
        <div className="flex items-center justify-around h-14 px-2">
          {navItems.map((item) => {
            const isActive = currentPage === item.id
            return (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className="flex flex-col items-center justify-center w-14 h-12 rounded-lg transition-all duration-200 hover:bg-neutral-50 active:scale-90"
              >
                <item.icon active={isActive} className={`w-6 h-6 transition-colors duration-200 ${isActive ? 'text-black' : 'text-neutral-400'}`} />
                <span className={`text-[10px] mt-0.5 transition-colors duration-200 ${isActive ? 'text-black font-medium' : 'text-neutral-400'}`}>
                  {item.label}
                </span>
              </button>
            )
          })}
          <button
            onClick={() => navigateTo('profile')}
            className="flex flex-col items-center justify-center w-14 h-12 rounded-lg transition-all duration-200 hover:bg-neutral-50 active:scale-90"
          >
            <div className={`w-6 h-6 rounded-full border-2 transition-colors duration-200 ${currentPage === 'profile' || currentPage === 'user-profile' ? 'border-black' : 'border-neutral-300'} overflow-hidden`}>
              {user?.profile_image ? (
                <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-neutral-200 flex items-center justify-center">
                  <span className="text-[8px] text-neutral-500">{user?.username?.[0]?.toUpperCase() || '?'}</span>
                </div>
              )}
            </div>
            <span className={`text-[10px] mt-0.5 transition-colors duration-200 ${(currentPage === 'profile' || currentPage === 'user-profile') ? 'text-black font-medium' : 'text-neutral-400'}`}>
              Profile
            </span>
          </button>
        </div>
      </nav>

      {/* Auth Modal */}
      <AuthModal />
    </div>
  )
}
