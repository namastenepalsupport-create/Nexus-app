'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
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
import { CallOverlay } from './call-overlay'
import { useCall } from '@/context/call-context'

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
  const { callState, callType, callerName, callerProfileImage, localStream, remoteStream, answerCall, rejectCall, endCall, replaceVideoTrack } = useCall()

  // Ringtone for incoming calls
  const ringtoneRef = useRef<HTMLAudioElement | null>(null)

  // Play/stop ringtone on incoming calls
  useEffect(() => {
    if (callState === 'incoming') {
      if (!ringtoneRef.current) {
        ringtoneRef.current = new Audio('/sounds/ringtone.wav')
        ringtoneRef.current.loop = true
      }
      ringtoneRef.current.play().catch(() => {})
    } else {
      if (ringtoneRef.current) {
        ringtoneRef.current.pause()
        ringtoneRef.current.currentTime = 0
        ringtoneRef.current = null
      }
    }
    return () => {
      if (ringtoneRef.current) {
        ringtoneRef.current.pause()
        ringtoneRef.current.currentTime = 0
      }
    }
  }, [callState])

  // Unread badge counts
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [unreadMessages, setUnreadMessages] = useState(0)

  // Fetch unread notification & message counts
  const fetchUnreadCounts = useCallback(async () => {
    if (!user?.id) return
    try {
      const notifRes = await fetch(`/api/notifications?userId=${user.id}`)
      if (notifRes.ok) {
        const notifData = await notifRes.json()
        const unread = (notifData.notifications || []).filter((n: { read: boolean }) => !n.read).length
        setUnreadNotifications(unread)
      }
    } catch {}
    try {
      const msgRes = await fetch(`/api/messages?userId=${user.id}`)
      if (msgRes.ok) {
        const msgData = await msgRes.json()
        const conversations = msgData.conversations || []
        const totalUnread = conversations.reduce((sum: number, c: { unreadCount: number }) => sum + (c.unreadCount || 0), 0)
        setUnreadMessages(totalUnread)
      }
    } catch {}
  }, [user?.id])

  // Poll unread counts on mount and every 15 seconds
  useEffect(() => {
    if (user?.id) {
      fetchUnreadCounts()
      const interval = setInterval(fetchUnreadCounts, 15000)
      return () => clearInterval(interval)
    }
  }, [user?.id, fetchUnreadCounts])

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
              body: JSON.stringify({
                access_token: session.access_token,
                refresh_token: session.refresh_token,
              }),
            })
            const data = await res.json()
            if (res.ok && data.profile) {
              setUser(data.profile)
              // If the server returned a refreshed session, use it
              const updatedSession = data.session || session
              setSession(updatedSession)
              localStorage.setItem('nexus_session', JSON.stringify(updatedSession))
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

  // Run database migrations once per session
  useEffect(() => {
    const runMigrations = async () => {
      try {
        await fetch('/api/migrate', { method: 'POST' }).catch(() => {})
      } catch {
        // Silently ignore migration errors
      }
    }
    runMigrations()
  }, [])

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
                    {unreadNotifications > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
                        {unreadNotifications > 99 ? '99+' : unreadNotifications}
                      </span>
                    )}
                  </button>
                  <button onClick={() => navigateTo('messages')} className="relative p-1.5 hover:bg-accent rounded-full transition-colors">
                    <MessageIcon className="w-5 h-5" />
                    {unreadMessages > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
                        {unreadMessages > 99 ? '99+' : unreadMessages}
                      </span>
                    )}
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

      {/* Global Incoming Call Banner */}
      <AnimatePresence>
        {callState === 'incoming' && (
          <motion.div
            key="incoming-call-banner"
            initial={{ y: -100 }}
            animate={{ y: 0 }}
            exit={{ y: -100 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="fixed top-0 left-0 right-0 z-[200] text-white px-4 py-3 flex items-center justify-between safe-area-top max-w-lg mx-auto overflow-hidden"
          >
            {/* Background blur with caller image */}
            {callerProfileImage && (
              <>
                <img src={callerProfileImage} alt="" className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-30" />
                <div className="absolute inset-0 bg-neutral-900/85" />
              </>
            )}
            {!callerProfileImage && (
              <div className="absolute inset-0 bg-neutral-900" />
            )}
            <div className="flex items-center gap-3 relative z-10">
              <motion.div
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="w-10 h-10 rounded-full overflow-hidden border border-white/20"
              >
                {callerProfileImage ? (
                  <img src={callerProfileImage} alt={callerName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center">
                    <span className="text-lg font-bold">{callerName?.[0]?.toUpperCase() || '?'}</span>
                  </div>
                )}
              </motion.div>
              <div>
                <p className="text-sm font-semibold">{callerName}</p>
                <div className="flex items-center gap-1.5">
                  {callType === 'video' ? (
                    <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3 text-neutral-400">
                      <path d="M23 7L16 12L23 17V7Z" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                      <rect x="1" y="5" width="15" height="14" rx="2" stroke="currentColor" strokeWidth={1.5} />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3 text-neutral-400">
                      <path d="M22 16.92V19.92C22 20.48 21.56 20.93 21 20.97C20.17 21.03 19.35 20.99 18.55 20.84C16.87 20.51 15.29 19.83 13.9 18.85C12.62 17.96 11.51 16.87 10.62 15.59C9.64 14.2 8.96 12.62 8.63 10.94C8.48 10.14 8.44 9.32 8.5 8.49C8.54 7.93 8.99 7.5 9.55 7.5H12.55C13.02 7.5 13.42 7.84 13.49 8.3C13.55 8.74 13.66 9.17 13.81 9.58C13.93 9.9 13.85 10.26 13.6 10.5L12.31 11.79C13.13 13.3 14.39 14.56 15.9 15.38L17.19 14.09C17.43 13.85 17.79 13.77 18.11 13.89C18.52 14.04 18.95 14.15 19.39 14.21C19.86 14.28 20.2 14.68 20.2 15.15V16.92H22Z" fill="currentColor" />
                    </svg>
                  )}
                  <p className="text-xs text-neutral-400">{callType === 'video' ? 'Video' : 'Audio'} · Incoming...</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 relative z-10">
              <button
                onClick={rejectCall}
                className="w-10 h-10 rounded-full bg-red-500 flex items-center justify-center active:scale-90 transition-transform"
              >
                <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white">
                  <path d="M18.5 5.5L5.5 18.5" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" />
                  <path d="M5.5 5.5L18.5 18.5" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" />
                </svg>
              </button>
              <button
                onClick={answerCall}
                className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center active:scale-90 transition-transform"
              >
                <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white">
                  <path d="M22 16.92V19.92C22 20.48 21.56 20.93 21 20.97C20.17 21.03 19.35 20.99 18.55 20.84C16.87 20.51 15.29 19.83 13.9 18.85C12.62 17.96 11.51 16.87 10.62 15.59C9.64 14.2 8.96 12.62 8.63 10.94C8.48 10.14 8.44 9.32 8.5 8.49C8.54 7.93 8.99 7.5 9.55 7.5H12.55C13.02 7.5 13.42 7.84 13.49 8.3C13.55 8.74 13.66 9.17 13.81 9.58C13.93 9.9 13.85 10.26 13.6 10.5L12.31 11.79C13.13 13.3 14.39 14.56 15.9 15.38L17.19 14.09C17.43 13.85 17.79 13.77 18.11 13.89C18.52 14.04 18.95 14.15 19.39 14.21C19.86 14.28 20.2 14.68 20.2 15.15V16.92H22Z" fill="currentColor" />
                </svg>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full CallOverlay for outgoing, connected, no-answer, and rejected states */}
      {(callState === 'outgoing' || callState === 'connected' || callState === 'no-answer' || callState === 'rejected') && (
        <CallOverlay
          callState={callState}
          callType={callType}
          callerName={callerName}
          callerProfileImage={callerProfileImage}
          localStream={localStream}
          remoteStream={remoteStream}
          onAnswer={answerCall}
          onReject={rejectCall}
          onEnd={endCall}
          onSwitchCameraTrack={replaceVideoTrack}
        />
      )}
    </div>
  )
}
