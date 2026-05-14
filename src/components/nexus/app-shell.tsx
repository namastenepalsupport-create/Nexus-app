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
  { id: 'reels' as const, icon: ReelsIcon, label: 'Shorts' },
  { id: 'notifications' as const, icon: HeartIcon, label: 'Alerts' },
]

export function AppShell() {
  const { currentPage, navigateTo } = useAppStore()
  const { user, isAuthenticated, isLoading, authView, setUser, setSession, setLoading, setAuthView } = useAuthStore()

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

  // Check if we're in immersive mode (reels, story-create)
  const isImmersive = currentPage === 'reels' || currentPage === 'story-create'

  return (
    <div className="min-h-screen flex flex-col bg-background max-w-lg mx-auto relative shadow-xl shadow-neutral-200/50 dark:shadow-neutral-900/50">
      {/* Top Header - hidden in immersive mode */}
      {!isImmersive && (
        <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border">
          <div className="flex items-center justify-between px-4 h-14">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigateTo('home')}>
              <NexusLogo className="w-8 h-8" />
              <span className="text-xl font-bold tracking-tight text-foreground">Nexus</span>
            </div>
            <div className="flex items-center gap-3">
              {isAuthenticated && (
                <>
                  <button onClick={() => navigateTo('notifications')} className="relative p-1.5 hover:bg-accent rounded-full transition-colors">
                    <HeartIcon className="w-5 h-5" />
                  </button>
                  <button onClick={() => navigateTo('messages')} className="relative p-1.5 hover:bg-accent rounded-full transition-colors">
                    <MessageIcon className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className={`flex-1 ${isImmersive ? 'overflow-hidden' : 'overflow-y-auto'}`}>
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

      {/* Bottom Navigation - simplified in immersive mode */}
      {!isImmersive && (
        <nav className="sticky bottom-0 z-50 bg-background/80 backdrop-blur-xl border-t border-border safe-area-bottom">
          <div className="flex items-center justify-around h-16 px-2">
          {navItems.map((item) => {
            const isActive = currentPage === item.id
            return (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className="flex flex-col items-center justify-center w-14 h-14 rounded-xl transition-all duration-200 hover:bg-accent active:scale-90"
              >
                <motion.div
                  animate={{ scale: isActive ? 1.1 : 1 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 17 }}
                >
                  <item.icon active={isActive} className={`w-7 h-7 transition-colors duration-200 ${isActive ? 'text-foreground' : 'text-muted-foreground'}`} />
                </motion.div>
                <span className={`text-[11px] mt-0.5 transition-all duration-200 ${isActive ? 'text-foreground font-semibold' : 'text-muted-foreground font-normal'}`}>
                  {item.label}
                </span>
              </button>
            )
          })}
          <button
            onClick={() => navigateTo('profile')}
            className="flex flex-col items-center justify-center w-14 h-14 rounded-xl transition-all duration-200 hover:bg-accent active:scale-90"
          >
            <motion.div
              animate={{ scale: (currentPage === 'profile' || currentPage === 'user-profile') ? 1.1 : 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 17 }}
            >
              <div className={`w-7 h-7 rounded-full border-2 transition-all duration-200 ${currentPage === 'profile' || currentPage === 'user-profile' ? 'border-foreground scale-110' : 'border-muted-foreground/40'} overflow-hidden`}>
                {user?.profile_image ? (
                  <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-muted flex items-center justify-center">
                    <span className="text-[9px] text-muted-foreground">{user?.username?.[0]?.toUpperCase() || '?'}</span>
                  </div>
                )}
              </div>
            </motion.div>
            <span className={`text-[11px] mt-0.5 transition-all duration-200 ${(currentPage === 'profile' || currentPage === 'user-profile') ? 'text-foreground font-semibold' : 'text-muted-foreground font-normal'}`}>
              Profile
            </span>
          </button>
        </div>
      </nav>
      )}
    </div>
  )
}
