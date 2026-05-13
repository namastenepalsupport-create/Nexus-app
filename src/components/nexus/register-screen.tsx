'use client'

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { NexusLogo } from './nexus-icons'

interface RegisterScreenProps {
  onSwitchToLogin: () => void
  onRegisterSuccess: () => void
}

export function RegisterScreen({ onSwitchToLogin, onRegisterSuccess }: RegisterScreenProps) {
  const { setUser, setSession } = useAuthStore()
  const [step, setStep] = useState(1) // 1: username, 2: email & password
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const handleNextStep = () => {
    setError('')
    if (!username.trim()) {
      setError('Username is required')
      return
    }
    if (username.length < 3) {
      setError('Username must be at least 3 characters')
      return
    }
    if (!/^[a-z0-9_]+$/.test(username)) {
      setError('Username can only contain lowercase letters, numbers, and underscores')
      return
    }
    setStep(2)
  }

  const handleRegister = async () => {
    setError('')
    if (!email.trim()) {
      setError('Email is required')
      return
    }
    if (!password) {
      setError('Password is required')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)
    try {
      // Register
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, username }),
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
        body: JSON.stringify({ email: email.trim(), password }),
      })
      const loginData = await loginRes.json()

      if (loginRes.ok && loginData.profile) {
        setUser(loginData.profile)
        setSession(loginData.session)
        localStorage.setItem('nexus_session', JSON.stringify(loginData.session))
        onRegisterSuccess()
      } else {
        // If auto-login fails, redirect to login
        setError('Account created! Please sign in.')
        setTimeout(() => onSwitchToLogin(), 1500)
      }
    } catch {
      setError('Network error. Please check your connection.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Header area */}
      <div className="flex-shrink-0 pt-16 pb-6 px-6">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col items-center"
        >
          <NexusLogo className="w-16 h-16" />
          <h1 className="text-3xl font-bold tracking-tight mt-6 text-black">
            Create account
          </h1>
          <p className="text-neutral-500 mt-2 text-center text-sm">
            {step === 1 ? 'Choose your unique username' : 'Add your email and password'}
          </p>
        </motion.div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-3 mt-6">
          <div className={`h-1 rounded-full transition-all duration-300 ${step >= 1 ? 'w-10 bg-black' : 'w-6 bg-neutral-200'}`} />
          <div className={`h-1 rounded-full transition-all duration-300 ${step >= 2 ? 'w-10 bg-black' : 'w-6 bg-neutral-200'}`} />
        </div>
      </div>

      {/* Form area */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.5 }}
        className="flex-1 px-6"
      >
        {step === 1 ? (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
          >
            {/* Username field */}
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1.5">Username</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400 text-sm">@</span>
                <input
                  type="text"
                  placeholder="your_username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  onKeyDown={(e) => e.key === 'Enter' && handleNextStep()}
                  autoComplete="username"
                  maxLength={30}
                  className="w-full pl-9 pr-4 py-3.5 rounded-xl border border-neutral-200 focus:border-black focus:ring-2 focus:ring-black/10 outline-none transition-all text-sm bg-neutral-50 focus:bg-white placeholder:text-neutral-400"
                />
              </div>
              <p className="text-xs text-neutral-400 mt-1.5">
                {username.length}/30 · lowercase letters, numbers, and underscores only
              </p>
            </div>

            {/* Error message */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 border border-red-100 rounded-xl px-4 py-3"
              >
                <p className="text-red-600 text-sm">{error}</p>
              </motion.div>
            )}

            {/* Next button */}
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={handleNextStep}
              className="w-full py-3.5 bg-black text-white rounded-xl font-semibold text-sm hover:bg-neutral-800 transition-all relative overflow-hidden"
            >
              Continue
            </motion.button>
          </motion.div>
        ) : (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
          >
            {/* Back button */}
            <button
              onClick={() => { setStep(1); setError('') }}
              className="flex items-center gap-1 text-sm text-neutral-500 hover:text-black transition-colors mb-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
              Back
            </button>

            {/* Selected username display */}
            <div className="bg-neutral-50 rounded-xl px-4 py-3 flex items-center gap-2">
              <span className="text-neutral-400 text-sm">@</span>
              <span className="text-sm font-medium">{username}</span>
              <svg className="w-4 h-4 text-green-500 ml-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>

            {/* Email field */}
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1.5">Email</label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRegister()}
                autoComplete="email"
                className="w-full px-4 py-3.5 rounded-xl border border-neutral-200 focus:border-black focus:ring-2 focus:ring-black/10 outline-none transition-all text-sm bg-neutral-50 focus:bg-white placeholder:text-neutral-400"
              />
            </div>

            {/* Password field */}
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  className="w-full px-4 py-3.5 rounded-xl border border-neutral-200 focus:border-black focus:ring-2 focus:ring-black/10 outline-none transition-all text-sm bg-neutral-50 focus:bg-white placeholder:text-neutral-400 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-600 transition-colors"
                >
                  {showPassword ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                </button>
              </div>
              {/* Password strength indicator */}
              {password && (
                <div className="flex gap-1 mt-2">
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                        password.length >= level * 3
                          ? level <= 1 ? 'bg-red-400' : level <= 2 ? 'bg-amber-400' : 'bg-green-500'
                          : 'bg-neutral-200'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1.5">Confirm password</label>
              <input
                type="password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRegister()}
                autoComplete="new-password"
                className="w-full px-4 py-3.5 rounded-xl border border-neutral-200 focus:border-black focus:ring-2 focus:ring-black/10 outline-none transition-all text-sm bg-neutral-50 focus:bg-white placeholder:text-neutral-400"
              />
              {confirmPassword && password !== confirmPassword && (
                <p className="text-xs text-red-500 mt-1">Passwords don&apos;t match</p>
              )}
            </div>

            {/* Error message */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 border border-red-100 rounded-xl px-4 py-3"
              >
                <p className="text-red-600 text-sm">{error}</p>
              </motion.div>
            )}

            {/* Register button */}
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={handleRegister}
              disabled={loading}
              className="w-full py-3.5 bg-black text-white rounded-xl font-semibold text-sm hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Creating account...</span>
                </div>
              ) : (
                'Create account'
              )}
            </motion.button>
          </motion.div>
        )}
      </motion.div>

      {/* Bottom section */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="flex-shrink-0 px-6 py-8"
      >
        <div className="text-center">
          <span className="text-sm text-neutral-500">Already have an account? </span>
          <button
            onClick={onSwitchToLogin}
            className="text-sm font-semibold text-black hover:underline transition-all"
          >
            Sign in
          </button>
        </div>

        <p className="text-[10px] text-neutral-400 text-center mt-6 leading-relaxed">
          By signing up, you agree to Nexus&apos;s Terms of Service and acknowledge our Privacy Policy.
        </p>
      </motion.div>
    </div>
  )
}
