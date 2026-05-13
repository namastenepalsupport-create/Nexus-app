'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppStore } from '@/stores/app-store'

interface TableStatus {
  name: string
  exists: boolean
}

interface BucketStatus {
  id: string
  name: string
  public: boolean
  exists: boolean
}

interface SetupStep {
  id: string
  label: string
  description: string
  status: 'pending' | 'running' | 'success' | 'error' | 'skipped'
  error?: string
}

export function SetupScreen() {
  const { navigateTo } = useAppStore()
  const [dbStatus, setDbStatus] = useState<'loading' | 'ready' | 'setup_needed'>('loading')
  const [tables, setTables] = useState<TableStatus[]>([])
  const [buckets, setBuckets] = useState<BucketStatus[]>([])
  const [personalToken, setPersonalToken] = useState('')
  const [setupMode, setSetupMode] = useState<'auto' | 'manual'>('manual')
  const [steps, setSteps] = useState<SetupStep[]>([
    { id: 'tables', label: 'Create Tables', description: 'profiles, posts, comments, likes, follows, messages, notifications, saved_posts', status: 'pending' },
    { id: 'rls', label: 'Row Level Security', description: 'Enable RLS and create policies for all tables', status: 'pending' },
    { id: 'triggers', label: 'Triggers & Functions', description: 'Auto profile creation, count updates', status: 'pending' },
    { id: 'indexes', label: 'Performance Indexes', description: 'Indexes for faster queries', status: 'pending' },
    { id: 'realtime', label: 'Realtime Publication', description: 'Enable realtime for live updates', status: 'pending' },
    { id: 'storage', label: 'Storage Policies', description: 'Bucket policies for images, videos, avatars', status: 'pending' },
    { id: 'profiles-backfill', label: 'Backfill Profiles', description: 'Create profiles for existing auth users', status: 'pending' },
  ])
  const [isRunning, setIsRunning] = useState(false)
  const [overallResult, setOverallResult] = useState<'idle' | 'success' | 'partial' | 'failed'>('idle')
  const [sqlSchema, setSqlSchema] = useState('')
  const [copied, setCopied] = useState(false)

  const checkStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/init-db')
      const data = await res.json()
      setDbStatus(data.status)
      setTables(data.tables || [])
      setBuckets(data.buckets || [])
    } catch {
      setDbStatus('setup_needed')
    }
  }, [])

  // Load initial data on mount
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/init-db', { signal: controller.signal })
      .then(res => res.json())
      .then(data => {
        setDbStatus(data.status)
        setTables(data.tables || [])
        setBuckets(data.buckets || [])
      })
      .catch(() => setDbStatus('setup_needed'))

    fetch('/api/sql-schema', { signal: controller.signal })
      .then(res => res.text())
      .then(text => setSqlSchema(text))
      .catch(() => setSqlSchema('-- Failed to load SQL schema'))

    return () => controller.abort()
  }, [])

  const runSetup = async () => {
    if (!personalToken.trim()) return
    setIsRunning(true)
    setOverallResult('idle')

    const newSteps = steps.map(s => ({ ...s, status: 'pending' as const, error: undefined }))
    setSteps(newSteps)

    let successCount = 0
    let failCount = 0

    for (let i = 0; i < newSteps.length; i++) {
      const step = newSteps[i]

      // Skip steps if tables are already done and it's the tables step
      if (step.id === 'tables') {
        const allTablesExist = tables.every(t => t.exists)
        if (allTablesExist) {
          newSteps[i] = { ...step, status: 'skipped' }
          setSteps([...newSteps])
          continue
        }
      }

      newSteps[i] = { ...step, status: 'running' }
      setSteps([...newSteps])

      try {
        const res = await fetch('/api/init-db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            personalAccessToken: personalToken.trim(),
            steps: [step.id],
          }),
        })

        const data = await res.json()
        const stepResult = data.results?.[step.id]

        if (stepResult?.success) {
          newSteps[i] = { ...step, status: 'success' }
          successCount++
        } else {
          const errorMsg = stepResult?.errors?.join(', ') || stepResult?.message || 'Unknown error'
          newSteps[i] = { ...step, status: 'error', error: errorMsg }
          failCount++
        }
      } catch (err) {
        newSteps[i] = { ...step, status: 'error', error: err instanceof Error ? err.message : 'Network error' }
        failCount++
      }

      setSteps([...newSteps])
    }

    if (failCount === 0) {
      setOverallResult('success')
    } else if (successCount > 0) {
      setOverallResult('partial')
    } else {
      setOverallResult('failed')
    }

    setIsRunning(false)

    // Refresh status
    setTimeout(() => checkStatus(), 2000)
  }

  const copySQL = async () => {
    try {
      await navigator.clipboard.writeText(sqlSchema)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback
      const textarea = document.createElement('textarea')
      textarea.value = sqlSchema
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const allDone = dbStatus === 'ready'

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-black rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-white text-2xl font-bold">N</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Database Setup</h1>
          <p className="text-neutral-500 mt-1">Configure your Supabase database for Nexus</p>
        </div>

        {/* Status Overview */}
        <div className="bg-neutral-50 rounded-2xl p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Database Status</h2>
            <span className={`text-xs px-2 py-1 rounded-full font-medium ${
              dbStatus === 'ready' ? 'bg-green-100 text-green-700' :
              dbStatus === 'setup_needed' ? 'bg-amber-100 text-amber-700' :
              'bg-neutral-100 text-neutral-500'
            }`}>
              {dbStatus === 'ready' ? 'Ready' : dbStatus === 'setup_needed' ? 'Setup Required' : 'Checking...'}
            </span>
          </div>

          {/* Tables */}
          <div className="mb-4">
            <p className="text-sm text-neutral-500 mb-2">Tables</p>
            <div className="grid grid-cols-2 gap-2">
              {tables.map(t => (
                <div key={t.name} className="flex items-center gap-2 text-sm">
                  <div className={`w-2 h-2 rounded-full ${t.exists ? 'bg-green-500' : 'bg-red-400'}`} />
                  <span className={t.exists ? 'text-neutral-700' : 'text-neutral-400'}>{t.name}</span>
                </div>
              ))}
              {tables.length === 0 && (
                <p className="text-sm text-neutral-400 col-span-2">Checking tables...</p>
              )}
            </div>
          </div>

          {/* Buckets */}
          <div>
            <p className="text-sm text-neutral-500 mb-2">Storage Buckets</p>
            <div className="grid grid-cols-3 gap-2">
              {buckets.map(b => (
                <div key={b.id} className="flex items-center gap-2 text-sm">
                  <div className={`w-2 h-2 rounded-full ${b.exists ? 'bg-green-500' : 'bg-red-400'}`} />
                  <span className={b.exists ? 'text-neutral-700' : 'text-neutral-400'}>{b.name}</span>
                </div>
              ))}
              {buckets.length === 0 && (
                <p className="text-sm text-neutral-400 col-span-3">Checking buckets...</p>
              )}
            </div>
          </div>
        </div>

        {allDone ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-8"
          >
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-green-700 mb-2">All Set!</h2>
            <p className="text-neutral-500 mb-6">Your database is fully configured and ready to use.</p>
            <button
              onClick={() => navigateTo('home')}
              className="bg-black text-white px-8 py-3 rounded-xl font-medium hover:bg-neutral-800 transition-colors"
            >
              Go to App
            </button>
          </motion.div>
        ) : (
          <>
            {/* Setup Mode Tabs */}
            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setSetupMode('manual')}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-all ${
                  setupMode === 'manual'
                    ? 'bg-black text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                Manual Setup (SQL Editor)
              </button>
              <button
                onClick={() => setSetupMode('auto')}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-all ${
                  setupMode === 'auto'
                    ? 'bg-black text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                Auto Setup (API Token)
              </button>
            </div>

            <AnimatePresence mode="wait">
              {setupMode === 'manual' ? (
                <motion.div
                  key="manual"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="space-y-4"
                >
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <p className="text-sm text-amber-800">
                      <strong>Steps:</strong> Copy the SQL below → Go to your{' '}
                      <a
                        href="https://app.supabase.com/project/gbxxdjtolyqtljozmvqn/sql"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-medium"
                      >
                        Supabase SQL Editor
                      </a>{' '}
                      → Paste &amp; Run → Come back and check status
                    </p>
                  </div>

                  <div className="relative">
                    <button
                      onClick={copySQL}
                      className="absolute top-3 right-3 bg-black text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-neutral-800 transition-colors z-10"
                    >
                      {copied ? 'Copied!' : 'Copy SQL'}
                    </button>
                    <pre className="bg-neutral-900 text-green-400 p-4 rounded-xl text-xs overflow-auto max-h-80 font-mono leading-relaxed">
                      {sqlSchema || 'Loading SQL schema...'}
                    </pre>
                  </div>

                  <button
                    onClick={checkStatus}
                    className="w-full py-3 bg-neutral-100 text-neutral-700 rounded-xl font-medium hover:bg-neutral-200 transition-colors"
                  >
                    Refresh Status
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="auto"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-4"
                >
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                    <p className="text-sm text-blue-800">
                      <strong>How to get your token:</strong> Go to{' '}
                      <a
                        href="https://app.supabase.com/account/tokens"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-medium"
                      >
                        Supabase Access Tokens
                      </a>{' '}
                      → Generate new token → Paste below
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-neutral-700 mb-1.5">
                      Personal Access Token
                    </label>
                    <input
                      type="password"
                      value={personalToken}
                      onChange={(e) => setPersonalToken(e.target.value)}
                      placeholder="sbpt_xxxxxxxxxxxxxxxx"
                      className="w-full px-4 py-3 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent bg-white"
                      disabled={isRunning}
                    />
                  </div>

                  {/* Steps Progress */}
                  <div className="space-y-2">
                    {steps.map((step) => (
                      <div
                        key={step.id}
                        className={`flex items-center gap-3 p-3 rounded-xl text-sm transition-colors ${
                          step.status === 'running' ? 'bg-blue-50' :
                          step.status === 'success' ? 'bg-green-50' :
                          step.status === 'error' ? 'bg-red-50' :
                          step.status === 'skipped' ? 'bg-neutral-50' :
                          'bg-neutral-50'
                        }`}
                      >
                        <div className="flex-shrink-0">
                          {step.status === 'pending' && <div className="w-5 h-5 rounded-full border-2 border-neutral-300" />}
                          {step.status === 'running' && (
                            <div className="w-5 h-5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
                          )}
                          {step.status === 'success' && (
                            <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          {step.status === 'error' && (
                            <svg className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          )}
                          {step.status === 'skipped' && (
                            <div className="w-5 h-5 rounded-full border-2 border-neutral-300 flex items-center justify-center">
                              <div className="w-2 h-2 bg-neutral-300 rounded-full" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`font-medium ${
                            step.status === 'success' ? 'text-green-700' :
                            step.status === 'error' ? 'text-red-700' :
                            step.status === 'running' ? 'text-blue-700' :
                            'text-neutral-600'
                          }`}>
                            {step.label}
                          </p>
                          {step.error && (
                            <p className="text-xs text-red-500 truncate">{step.error}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Run Button */}
                  <button
                    onClick={runSetup}
                    disabled={isRunning || !personalToken.trim()}
                    className={`w-full py-3 rounded-xl font-medium transition-all ${
                      isRunning || !personalToken.trim()
                        ? 'bg-neutral-200 text-neutral-400 cursor-not-allowed'
                        : 'bg-black text-white hover:bg-neutral-800 active:scale-[0.98]'
                    }`}
                  >
                    {isRunning ? 'Setting up...' : 'Run Full Setup'}
                  </button>

                  {/* Overall Result */}
                  {overallResult !== 'idle' && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`p-4 rounded-xl text-sm font-medium ${
                        overallResult === 'success' ? 'bg-green-50 text-green-700' :
                        overallResult === 'partial' ? 'bg-amber-50 text-amber-700' :
                        'bg-red-50 text-red-700'
                      }`}
                    >
                      {overallResult === 'success' && 'Database setup completed successfully! All tables, policies, and triggers are ready.'}
                      {overallResult === 'partial' && 'Setup completed with some issues. Check the individual steps above for details.'}
                      {overallResult === 'failed' && 'Setup failed. Please check your personal access token and try again, or use the manual setup option.'}
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}

        {/* Footer */}
        <div className="mt-8 text-center">
          <button
            onClick={() => navigateTo('home')}
            className="text-sm text-neutral-400 hover:text-neutral-600 transition-colors"
          >
            ← Back to App
          </button>
        </div>
      </div>
    </div>
  )
}
