'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { NexusLogo, BackIcon, CloseIcon } from './nexus-icons'

export function AuthModal() {
  const { showAuth, authMode, setShowAuth } = useAppStore()
  const { setUser, setSession, isAuthenticated } = useAuthStore()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Login fields
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Register fields
  const [regEmail, setRegEmail] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regUsername, setRegUsername] = useState('')

  // Forgot password fields
  const [forgotEmail, setForgotEmail] = useState('')

  if (!showAuth || isAuthenticated) return null

  const handleLogin = async () => {
    setError('')
    setSuccess('')
    if (!loginEmail || !loginPassword) {
      setError('Please fill in all fields')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Login failed')
        return
      }

      setUser(data.profile)
      setSession(data.session)

      // Store session in localStorage for auto-login
      localStorage.setItem('nexus_session', JSON.stringify(data.session))

      setShowAuth(false)
      setLoginEmail('')
      setLoginPassword('')
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async () => {
    setError('')
    setSuccess('')
    if (!regEmail || !regPassword || !regUsername) {
      setError('Please fill in all fields')
      return
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    if (regUsername.length < 3) {
      setError('Username must be at least 3 characters')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: regEmail, password: regPassword, username: regUsername }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Registration failed')
        return
      }

      // Auto-login after registration
      const loginRes = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: regEmail, password: regPassword }),
      })
      const loginData = await loginRes.json()

      if (loginRes.ok) {
        setUser(loginData.profile)
        setSession(loginData.session)
        localStorage.setItem('nexus_session', JSON.stringify(loginData.session))
        setShowAuth(false)
      } else {
        setSuccess('Registration successful! Please sign in.')
        setShowAuth(true, 'login')
      }

      setRegEmail('')
      setRegPassword('')
      setRegUsername('')
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async () => {
    setError('')
    setSuccess('')
    if (!forgotEmail) {
      setError('Please enter your email')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to send reset email')
        return
      }
      setSuccess('Password reset email sent! Check your inbox.')
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const titles: Record<string, string> = {
    login: 'Welcome back',
    register: 'Create account',
    forgot: 'Reset password',
  }

  const subtitles: Record<string, string> = {
    login: 'Sign in to your Nexus account',
    register: 'Join the Nexus community',
    forgot: "We'll send you a reset link",
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={() => setShowAuth(false)}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        transition={{ type: 'spring', duration: 0.4, bounce: 0.15 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative p-6 pb-2">
          <button
            onClick={() => setShowAuth(false)}
            className="absolute top-4 right-4 p-1 rounded-full hover:bg-neutral-100 transition-colors"
          >
            <CloseIcon className="w-5 h-5 text-neutral-500" />
          </button>

          <div className="flex justify-center mb-4">
            <NexusLogo className="w-12 h-12" />
          </div>
          <h2 className="text-xl font-bold text-center text-neutral-900">{titles[authMode]}</h2>
          <p className="text-sm text-neutral-500 text-center mt-1">{subtitles[authMode]}</p>
        </div>

        {/* Form Content */}
        <div className="p-6 pt-4">
          <AnimatePresence mode="wait">
            {authMode === 'login' && (
              <motion.div
                key="login"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <input
                  type="email"
                  placeholder="Email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 focus:border-black focus:ring-1 focus:ring-black outline-none transition-all text-sm bg-neutral-50 focus:bg-white"
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 focus:border-black focus:ring-1 focus:ring-black outline-none transition-all text-sm bg-neutral-50 focus:bg-white"
                />
                <div className="text-right">
                  <button
                    onClick={() => setShowAuth(true, 'forgot')}
                    className="text-xs text-neutral-500 hover:text-black transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <button
                  onClick={handleLogin}
                  disabled={loading}
                  className="w-full py-3 bg-black text-white rounded-xl font-medium text-sm hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
                >
                  {loading ? 'Signing in...' : 'Sign in'}
                </button>
                <div className="text-center pt-2">
                  <span className="text-sm text-neutral-500">Don&apos;t have an account? </span>
                  <button
                    onClick={() => setShowAuth(true, 'register')}
                    className="text-sm font-medium text-black hover:underline"
                  >
                    Sign up
                  </button>
                </div>
              </motion.div>
            )}

            {authMode === 'register' && (
              <motion.div
                key="register"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <input
                  type="text"
                  placeholder="Username"
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 focus:border-black focus:ring-1 focus:ring-black outline-none transition-all text-sm bg-neutral-50 focus:bg-white"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 focus:border-black focus:ring-1 focus:ring-black outline-none transition-all text-sm bg-neutral-50 focus:bg-white"
                />
                <input
                  type="password"
                  placeholder="Password (6+ characters)"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleRegister()}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 focus:border-black focus:ring-1 focus:ring-black outline-none transition-all text-sm bg-neutral-50 focus:bg-white"
                />
                <button
                  onClick={handleRegister}
                  disabled={loading}
                  className="w-full py-3 bg-black text-white rounded-xl font-medium text-sm hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
                >
                  {loading ? 'Creating account...' : 'Create account'}
                </button>
                <div className="text-center pt-2">
                  <span className="text-sm text-neutral-500">Already have an account? </span>
                  <button
                    onClick={() => setShowAuth(true, 'login')}
                    className="text-sm font-medium text-black hover:underline"
                  >
                    Sign in
                  </button>
                </div>
              </motion.div>
            )}

            {authMode === 'forgot' && (
              <motion.div
                key="forgot"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <button
                  onClick={() => setShowAuth(true, 'login')}
                  className="flex items-center gap-1 text-sm text-neutral-500 hover:text-black transition-colors mb-2"
                >
                  <BackIcon className="w-4 h-4" />
                  Back to login
                </button>
                <input
                  type="email"
                  placeholder="Email address"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleForgotPassword()}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 focus:border-black focus:ring-1 focus:ring-black outline-none transition-all text-sm bg-neutral-50 focus:bg-white"
                />
                <button
                  onClick={handleForgotPassword}
                  disabled={loading}
                  className="w-full py-3 bg-black text-white rounded-xl font-medium text-sm hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
                >
                  {loading ? 'Sending...' : 'Send reset link'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error / Success Messages */}
          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="text-red-500 text-xs text-center mt-3"
              >
                {error}
              </motion.p>
            )}
            {success && (
              <motion.p
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="text-green-600 text-xs text-center mt-3"
              >
                {success}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  )
}
