'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { StoryGroup, StoryReaction } from '@/types'
import { useAuthStore } from '@/stores/auth-store'

interface StoryViewerProps {
  storyGroups: StoryGroup[]
  initialGroupIndex: number
  onClose: () => void
}

const REACTION_EMOJIS = ['❤️', '😂', '😮', '😢', '👏', '🔥', '💕', '🎉']

export function StoryViewer({ storyGroups, initialGroupIndex, onClose }: StoryViewerProps) {
  const { user } = useAuthStore()
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex)
  const [storyIndex, setStoryIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [showReactions, setShowReactions] = useState(false)
  const [reactions, setReactions] = useState<StoryReaction[]>([])
  const [reactionSent, setReactionSent] = useState<string | null>(null)
  const [showViewers, setShowViewers] = useState(false)
  const [audioEnabled, setAudioEnabled] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const touchStartX = useRef<number>(0)
  const touchStartY = useRef<number>(0)
  const touchStartTime = useRef<number>(0)

  const currentGroup = storyGroups[groupIndex]
  const currentStory = currentGroup?.stories[storyIndex]

  // Mark story as viewed
  const markViewed = useCallback(async (storyId: string) => {
    if (!user) return
    try {
      await fetch('/api/stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'view', story_id: storyId, user_id: user.id }),
      })
    } catch {}
  }, [user])

  // Load reactions for current story
  useEffect(() => {
    if (!currentStory) return
    fetch(`/api/stories?storyId=${currentStory.id}`)
      .then(res => res.json())
      .then(data => setReactions(data.reactions || []))
      .catch(() => {})

    // Mark as viewed
    markViewed(currentStory.id)
  }, [currentStory, markViewed])

  const goNext = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    setProgress(0)

    if (storyIndex < currentGroup.stories.length - 1) {
      setStoryIndex(prev => prev + 1)
    } else if (groupIndex < storyGroups.length - 1) {
      setGroupIndex(prev => prev + 1)
      setStoryIndex(0)
    } else {
      onClose()
    }
  }, [storyIndex, groupIndex, currentGroup, storyGroups.length, onClose])

  const goPrev = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    setProgress(0)

    if (storyIndex > 0) {
      setStoryIndex(prev => prev - 1)
    } else if (groupIndex > 0) {
      setGroupIndex(prev => prev - 1)
      const prevGroup = storyGroups[groupIndex - 1]
      setStoryIndex(prevGroup.stories.length - 1)
    }
  }, [storyIndex, groupIndex, storyGroups])

  // Progress timer
  useEffect(() => {
    if (!currentStory || isPaused) return

    const duration = (currentStory.duration || 5) * 1000
    const interval = 50
    let elapsed = 0

    timerRef.current = setInterval(() => {
      elapsed += interval
      setProgress((elapsed / duration) * 100)
      if (elapsed >= duration) {
        goNext()
      }
    }, interval)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [currentStory, isPaused, groupIndex, storyIndex, goNext])

  // Play music for current story
  useEffect(() => {
    if (!currentStory?.music_url || !audioRef.current) return
    const audio = audioRef.current
    audio.src = currentStory.music_url
    audio.volume = 0.3
    if (audioEnabled) {
      audio.play().catch(() => {})
    }
    return () => {
      audio.pause()
      audio.currentTime = 0
    }
  }, [currentStory, audioEnabled])

  // Video auto-play
  useEffect(() => {
    if (currentStory?.media_type === 'video' && videoRef.current) {
      videoRef.current.currentTime = 0
      if (!isPaused) {
        videoRef.current.play().catch(() => {})
      }
    }
  }, [currentStory, isPaused])

  // Touch handling for swipe
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
    touchStartTime.current = Date.now()
    setIsPaused(true)
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsPaused(false)
    const deltaX = e.changedTouches[0].clientX - touchStartX.current
    const deltaY = e.changedTouches[0].clientY - touchStartY.current
    const deltaTime = Date.now() - touchStartTime.current

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX > 50) goPrev()
      else if (deltaX < -50) goNext()
    } else if (deltaY > 80 && deltaTime < 300) {
      onClose()
    }
  }

  // Handle click for next/prev
  const handleClick = (e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const x = e.clientX - rect.left
    const width = rect.width

    if (x < width * 0.3) goPrev()
    else goNext()
  }

  // Long press to pause
  const handlePointerDown = () => {
    setIsPaused(true)
  }

  const handlePointerUp = () => {
    setIsPaused(false)
  }

  // Send reaction
  const sendReaction = async (emoji: string) => {
    if (!user || !currentStory) return
    setReactionSent(emoji)
    setShowReactions(false)
    setTimeout(() => setReactionSent(null), 1500)

    try {
      await fetch('/api/stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'react',
          story_id: currentStory.id,
          user_id: user.id,
          emoji,
        }),
      })
      setReactions(prev => [...prev, {
        id: Date.now().toString(),
        story_id: currentStory.id,
        user_id: user.id,
        emoji,
        created_at: new Date().toISOString(),
        user: { id: user.id, username: user.username, email: user.email, profile_image: user.profile_image, bio: user.bio, followers_count: user.followers_count, following_count: user.following_count, device_id: user.device_id, created_at: user.created_at }
      }])
    } catch {}
  }

  // Quick react on double tap
  const lastTapRef = useRef<number>(0)
  const handleDoubleTap = () => {
    const now = Date.now()
    if (now - lastTapRef.current < 300) {
      sendReaction('❤️')
    }
    lastTapRef.current = now
  }

  if (!currentStory || !currentGroup) return null

  const isOwnStory = user?.id === currentGroup.user.id

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[200] bg-black flex flex-col select-none"
    >
      {/* Progress Bars */}
      <div className="absolute top-0 left-0 right-0 z-30 flex gap-1 px-2 pt-2">
        {currentGroup.stories.map((_, i) => (
          <div key={i} className="flex-1 h-[3px] bg-white/30 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-white rounded-full"
              style={{
                width: i < storyIndex ? '100%' : i === storyIndex ? `${progress}%` : '0%',
                transition: isPaused ? 'none' : 'width 50ms linear',
              }}
            />
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="absolute top-6 left-0 right-0 z-30 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-white/20 overflow-hidden border-2 border-white/50">
            {currentGroup.user.profile_image ? (
              <img src={currentGroup.user.profile_image} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-xs text-white font-medium">{currentGroup.user.username?.[0]?.toUpperCase()}</span>
              </div>
            )}
          </div>
          <div>
            <span className="text-white text-sm font-semibold">{currentGroup.user.username}</span>
            <span className="text-white/50 text-xs ml-2">
              {formatTimeAgo(currentStory.created_at)}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Audio toggle */}
          {currentStory.music_url && (
            <button
              onClick={() => setAudioEnabled(!audioEnabled)}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            >
              {audioEnabled ? (
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
                </svg>
              ) : (
                <svg className="w-5 h-5 text-white/50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75L19.5 12m0 0l2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
                </svg>
              )}
            </button>
          )}
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
          >
            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      {/* Story Content */}
      <div
        className="flex-1 relative"
        onClick={(e) => { handleClick(e); handleDoubleTap(); }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        {/* Image Story */}
        {currentStory.media_type === 'image' && (
          <img
            src={currentStory.media_url}
            alt=""
            className="w-full h-full object-contain"
          />
        )}

        {/* Video Story */}
        {currentStory.media_type === 'video' && (
          <video
            ref={videoRef}
            src={currentStory.media_url}
            playsInline
            loop
            muted={!audioEnabled}
            className="w-full h-full object-contain"
          />
        )}

        {/* Pause indicator */}
        <AnimatePresence>
          {isPaused && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              <div className="w-16 h-16 rounded-full bg-black/30 flex items-center justify-center backdrop-blur-sm">
                <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Reaction animation */}
        <AnimatePresence>
          {reactionSent && (
            <motion.div
              initial={{ opacity: 0, scale: 0, y: 0 }}
              animate={{ opacity: 1, scale: 1.5, y: -80 }}
              exit={{ opacity: 0, scale: 0.5, y: -150 }}
              transition={{ duration: 1.2, ease: 'easeOut' }}
              className="absolute bottom-32 left-1/2 -translate-x-1/2 text-5xl pointer-events-none"
            >
              {reactionSent}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Caption */}
        {currentStory.caption && (
          <div className="absolute bottom-24 left-0 right-0 px-6 text-center">
            <p className="text-white text-sm font-medium drop-shadow-lg whitespace-pre-wrap">
              {currentStory.caption}
            </p>
          </div>
        )}

        {/* Music indicator */}
        {currentStory.music_title && (
          <div className="absolute bottom-14 left-4 right-4">
            <div className="flex items-center gap-2 bg-black/30 backdrop-blur-sm rounded-full px-3 py-1.5">
              <div className="flex gap-[2px] items-end">
                {[1, 2, 3, 4].map(i => (
                  <motion.div
                    key={i}
                    animate={audioEnabled ? {
                      height: [4, 12 + Math.random() * 8, 4],
                    } : { height: 4 }}
                    transition={{
                      duration: 0.5 + Math.random() * 0.3,
                      repeat: Infinity,
                      repeatType: 'reverse',
                    }}
                    className="w-[3px] bg-white/80 rounded-full"
                    style={{ height: 4 }}
                  />
                ))}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-medium truncate">{currentStory.music_title}</p>
                {currentStory.music_artist && (
                  <p className="text-white/60 text-[10px] truncate">{currentStory.music_artist}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Reaction bar */}
      <div className="absolute bottom-4 left-0 right-0 z-30 px-4 pb-6">
        {user && !isOwnStory && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowReactions(!showReactions)}
              className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <span className="text-xl">😊</span>
            </button>
            <input
              type="text"
              placeholder={`Reply to ${currentGroup.user.username}...`}
              className="flex-1 px-4 py-2.5 bg-white/10 backdrop-blur-sm rounded-full text-white text-sm placeholder:text-white/40 outline-none border border-white/10 focus:border-white/30"
            />
            <button
              onClick={() => sendReaction('❤️')}
              className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <span className="text-xl">❤️</span>
            </button>
          </div>
        )}

        {/* Own story - show view count */}
        {isOwnStory && (
          <div className="flex items-center justify-center gap-4">
            <button className="flex items-center gap-1.5 text-white/60 text-xs hover:text-white/80 transition-colors">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Viewers
            </button>
            {reactions.length > 0 && (
              <div className="flex items-center gap-1">
                {Array.from(new Set(reactions.map(r => r.emoji))).slice(0, 4).map(emoji => (
                  <span key={emoji} className="text-sm">{emoji}</span>
                ))}
                <span className="text-white/60 text-xs">{reactions.length}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reaction Picker */}
      <AnimatePresence>
        {showReactions && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-20 left-4 right-4 z-40 bg-neutral-900/95 backdrop-blur-xl rounded-2xl p-3"
          >
            <div className="flex items-center justify-around">
              {REACTION_EMOJIS.map(emoji => (
                <motion.button
                  key={emoji}
                  whileTap={{ scale: 1.4 }}
                  onClick={() => sendReaction(emoji)}
                  className="text-3xl p-2 hover:bg-white/10 rounded-xl transition-colors active:scale-125"
                >
                  {emoji}
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden audio element for music */}
      <audio ref={audioRef} preload="auto" />
    </motion.div>
  )
}

function formatTimeAgo(date: string) {
  const now = new Date()
  const past = new Date(date)
  const diff = now.getTime() - past.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  if (hours < 24) return `${hours}h`
  return past.toLocaleDateString()
}
