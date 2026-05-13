'use client'

import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface SplashScreenProps {
  onComplete: () => void
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [phase, setPhase] = useState<'logo-in' | 'text-in' | 'subtitle-in' | 'fade-out'>('logo-in')

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase('text-in'), 400),
      setTimeout(() => setPhase('subtitle-in'), 800),
      setTimeout(() => setPhase('fade-out'), 2200),
      setTimeout(() => onComplete(), 2800),
    ]
    return () => timers.forEach(clearTimeout)
  }, [onComplete])

  return (
    <AnimatePresence>
      {phase !== 'fade-out' && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: 'easeInOut' }}
          className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-black"
        >
          {/* Animated background gradient */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.5, ease: 'easeOut' }}
            className="absolute inset-0"
            style={{
              background: 'radial-gradient(circle at 50% 40%, rgba(255,255,255,0.06) 0%, transparent 60%)',
            }}
          />

          {/* Logo */}
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{
              type: 'spring',
              stiffness: 200,
              damping: 15,
              duration: 0.8,
            }}
            className="relative z-10"
          >
            <motion.div
              animate={{
                boxShadow: [
                  '0 0 0 0 rgba(255,255,255,0)',
                  '0 0 60px 10px rgba(255,255,255,0.08)',
                  '0 0 0 0 rgba(255,255,255,0)',
                ],
              }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              className="w-24 h-24 bg-white rounded-[28px] flex items-center justify-center"
            >
              <svg viewBox="0 0 48 48" fill="none" className="w-14 h-14">
                <path d="M14 16L20.5 28V16H23V32H19.5L13 20V32H10.5V16H14Z" fill="black" />
                <path d="M27 16H30L35 24V16H37.5V32H34.5L29.5 24V32H27V16Z" fill="black" />
              </svg>
            </motion.div>
          </motion.div>

          {/* App Name */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={phase === 'text-in' || phase === 'subtitle-in' ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="relative z-10 text-white text-4xl font-bold tracking-tight mt-8"
          >
            Nexus
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={phase === 'subtitle-in' ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="relative z-10 text-white/40 text-sm tracking-widest uppercase mt-3"
          >
            by Namaste Nepal
          </motion.p>

          {/* Loading dots */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="absolute bottom-20 flex gap-2"
          >
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                animate={{
                  scale: [1, 1.4, 1],
                  opacity: [0.3, 0.8, 0.3],
                }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                  delay: i * 0.2,
                  ease: 'easeInOut',
                }}
                className="w-1.5 h-1.5 bg-white/40 rounded-full"
              />
            ))}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
