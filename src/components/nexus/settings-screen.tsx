'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from 'next-themes'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { BackIcon, NexusLogo } from './nexus-icons'

export function SettingsScreen() {
  const { user, logout } = useAuthStore()
  const { navigateTo } = useAppStore()
  const { theme, setTheme } = useTheme()
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [notificationsEnabled, setNotificationsEnabled] = useState(true)
  const [privateAccount, setPrivateAccount] = useState(false)

  const darkMode = theme === 'dark'

  const handleLogout = () => {
    logout()
    localStorage.removeItem('nexus_session')
    navigateTo('home')
  }

  const handleDeleteAccount = async () => {
    if (!user) return
    try {
      await fetch('/api/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      })
      logout()
      localStorage.removeItem('nexus_session')
      navigateTo('home')
    } catch (err) {
      console.error('Delete account error:', err)
    }
  }

  const toggleDarkMode = () => {
    setTheme(darkMode ? 'light' : 'dark')
  }

  return (
    <div className="min-h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
        <button onClick={() => navigateTo('profile')} className="p-1 hover:bg-accent rounded-full transition-colors">
          <BackIcon className="w-5 h-5" />
        </button>
        <h2 className="font-semibold text-sm">Settings</h2>
      </div>

      <div className="p-4 space-y-6">
        {/* Account Section */}
        <section>
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Account</h3>
          <div className="bg-secondary rounded-2xl overflow-hidden divide-y divide-border">
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-sm font-medium">Username</p>
                <p className="text-xs text-muted-foreground">{user?.username}</p>
              </div>
              <svg className="w-4 h-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </div>
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-sm font-medium">Email</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
              </div>
              <svg className="w-4 h-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </div>
            <button className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-accent transition-colors">
              <p className="text-sm font-medium">Change password</p>
              <svg className="w-4 h-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </div>
        </section>

        {/* Privacy Section */}
        <section>
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Privacy</h3>
          <div className="bg-secondary rounded-2xl overflow-hidden divide-y divide-border">
            <div className="flex items-center justify-between px-4 py-3.5">
              <div>
                <p className="text-sm font-medium">Private account</p>
                <p className="text-xs text-muted-foreground">Only followers can see your posts</p>
              </div>
              <button
                onClick={() => setPrivateAccount(!privateAccount)}
                className={`w-11 h-6 rounded-full transition-colors relative ${privateAccount ? 'bg-primary' : 'bg-neutral-300'}`}
              >
                <motion.div
                  className="w-5 h-5 bg-white rounded-full absolute top-0.5 shadow-sm"
                  animate={{ x: privateAccount ? 22 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Notifications Section */}
        <section>
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Notifications</h3>
          <div className="bg-secondary rounded-2xl overflow-hidden divide-y divide-border">
            <div className="flex items-center justify-between px-4 py-3.5">
              <p className="text-sm font-medium">Push notifications</p>
              <button
                onClick={() => setNotificationsEnabled(!notificationsEnabled)}
                className={`w-11 h-6 rounded-full transition-colors relative ${notificationsEnabled ? 'bg-primary' : 'bg-neutral-300'}`}
              >
                <motion.div
                  className="w-5 h-5 bg-white rounded-full absolute top-0.5 shadow-sm"
                  animate={{ x: notificationsEnabled ? 22 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Appearance Section */}
        <section>
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Appearance</h3>
          <div className="bg-secondary rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5">
              <div className="flex items-center gap-3">
                {darkMode ? (
                  <svg className="w-5 h-5 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                  </svg>
                ) : (
                  <svg className="w-5 h-5 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                    <circle cx="12" cy="12" r="5"/>
                    <line x1="12" y1="1" x2="12" y2="3"/>
                    <line x1="12" y1="21" x2="12" y2="23"/>
                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                    <line x1="1" y1="12" x2="3" y2="12"/>
                    <line x1="21" y1="12" x2="23" y2="12"/>
                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
                    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
                  </svg>
                )}
                <p className="text-sm font-medium">Dark mode</p>
              </div>
              <button
                onClick={toggleDarkMode}
                className={`w-11 h-6 rounded-full transition-colors relative ${darkMode ? 'bg-primary' : 'bg-neutral-300'}`}
              >
                <motion.div
                  className="w-5 h-5 bg-white rounded-full absolute top-0.5 shadow-sm"
                  animate={{ x: darkMode ? 22 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Support Section */}
        <section>
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Support</h3>
          <div className="bg-secondary rounded-2xl overflow-hidden divide-y divide-border">
            <button className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-accent transition-colors">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                  <circle cx="12" cy="12" r="10"/>
                  <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                  <line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
                <p className="text-sm font-medium">Help Center</p>
              </div>
              <svg className="w-4 h-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
            <button className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-accent transition-colors">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                  <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/>
                  <line x1="4" y1="22" x2="4" y2="15"/>
                </svg>
                <p className="text-sm font-medium">Report a problem</p>
              </div>
              <svg className="w-4 h-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </div>
        </section>

        {/* About */}
        <section>
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">About</h3>
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
            className="bg-secondary rounded-2xl px-4 py-6 flex flex-col items-center"
          >
            <NexusLogo className="w-10 h-10 mb-2" />
            <p className="text-sm font-semibold">Nexus</p>
            <p className="text-xs text-muted-foreground">by Namaste Nepal</p>
            <p className="text-[10px] text-muted-foreground/60 mt-1">Version 1.0.0</p>
          </motion.div>
        </section>

        {/* Logout */}
        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={handleLogout}
          className="w-full py-3 bg-secondary text-sm font-medium rounded-xl hover:bg-accent transition-colors"
        >
          Log out
        </motion.button>

        {/* Delete Account */}
        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={() => setShowDeleteConfirm(true)}
          className="w-full py-3 text-sm font-medium text-destructive hover:bg-destructive/10 rounded-xl transition-colors"
        >
          Delete account
        </motion.button>
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
            onClick={() => setShowDeleteConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              className="bg-card rounded-2xl p-6 w-full max-w-sm"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-center mb-4">
                <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
                  <svg className="w-6 h-6 text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                    <line x1="12" y1="9" x2="12" y2="13"/>
                    <line x1="12" y1="17" x2="12.01" y2="17"/>
                  </svg>
                </div>
              </div>
              <h3 className="text-lg font-bold text-center">Delete account?</h3>
              <p className="text-sm text-muted-foreground text-center mt-2">
                This action is permanent and cannot be undone. All your data will be deleted.
              </p>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-2.5 bg-secondary rounded-xl text-sm font-medium hover:bg-accent transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteAccount}
                  className="flex-1 py-2.5 bg-red-500 text-white rounded-xl text-sm font-medium hover:bg-red-600 transition-colors"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
