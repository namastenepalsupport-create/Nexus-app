'use client'

import React, { useEffect, useCallback } from 'react'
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
import { SetupScreen } from './setup-screen'
import { SplashScreen } from './splash-screen'
import { LoginScreen } from './login-screen'
import { RegisterScreen } from './register-screen'
import { StoryCreateScreen } from './story-create-screen'

const navItems = [
  { id: 'home' as const, icon: HomeIcon, label: 'Home' },
  { id: 'search' as const, icon: SearchIcon, label: 'Search' },
  { id: 'upload' as const, icon: UploadIcon, label: 'Upload' },
  { id: 'reels' as const, icon: ReelsIcon, label: 'Reels' },
  { id: 'notifications' as const, icon: HeartIcon, label: 'Alerts' },
]

export function AppShell() {
  const { currentPage, navigateTo } = useAppStore()
  const { user, isAuthenticated, isLoading, authView, setUser, setSession, setLoading, setAuthView, logout } = useAuthStore()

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
              // Will transition to app after splash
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

  const handleSplashComplete = useCallback(() => {
    if (isAuthenticated) {
      setAuthView('app')
    } else {
      setAuthView('login')
    }
  }, [isAuthenticated, setAuthView])

  const handleLoginSuccess = useCallback(() => {
    setAuthView('app')
  }, [setAuthView])

  const handleRegisterSuccess = useCallback(() => {
    setAuthView('app')
  }, [setAuthView])

  // SPLASH SCREEN
  if (authView === 'splash' && isLoading) {
    return <SplashScreen onComplete={handleSplashComplete} />
  }

  // SPLASH finished but still deciding
  if (authView === 'splash' && !isLoading) {
    // Splash done, move to appropriate screen
    if (isAuthenticated) {
      // Render app directly
    } else {
      return (
        <LoginScreen
          onSwitchToRegister={() => setAuthView('register')}
          onLoginSuccess={handleLoginSuccess}
        />
      )
    }
  }

  // LOGIN SCREEN
  if (authView === 'login') {
    return (
      <LoginScreen
        onSwitchToRegister={() => setAuthView('register')}
        onLoginSuccess={handleLoginSuccess}
      />
    )
  }

  // REGISTER SCREEN
  if (authView === 'register') {
    return (
      <RegisterScreen
        onSwitchToLogin={() => setAuthView('login')}
        onRegisterSuccess={handleRegisterSuccess}
      />
    )
  }

  // MAIN APP (authView === 'app')
  const renderPage = () => {
    switch (currentPage) {
      case 'home': return <HomeFeed />
      case 'search': return <SearchScreen />
      case 'upload': return isAuthenticated ? <UploadScreen /> : <HomeFeed />
      case 'story-create': return isAuthenticated ? <StoryCreateScreen /> : <HomeFeed />
      case 'reels': return <ReelsScreen />
      case 'notifications': return isAuthenticated ? <NotificationsScreen /> : <HomeFeed />
      case 'profile': return <ProfileScreen />
      case 'user-profile': return <ProfileScreen />
      case 'messages': return isAuthenticated ? <MessagesScreen /> : <HomeFeed />
      case 'settings': return isAuthenticated ? <SettingsScreen /> : <HomeFeed />
      case 'admin': return <AdminDashboard />
      case 'setup': return <SetupScreen />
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
          <div className="flex items-center gap-3">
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
            {isAuthenticated && (
              <button onClick={logout} className="p-1 hover:opacity-60 transition-opacity" title="Sign out">
                <svg className="w-5 h-5 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                </svg>
              </button>
            )}
            <button onClick={() => navigateTo('setup')} className="relative p-1 hover:opacity-60 transition-opacity" title="Database Setup">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
              </svg>
            </button>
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
      <nav className="sticky bottom-0 z-50 bg-white/80 backdrop-blur-xl border-t border-neutral-100 safe-area-bottom">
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
    </div>
  )
}
