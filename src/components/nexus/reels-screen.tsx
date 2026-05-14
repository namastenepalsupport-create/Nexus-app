'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { HeartIcon, CommentIcon, ShareIcon, BookmarkIcon } from './nexus-icons'

interface Reel {
  id: string
  user_id: string
  media_url: string | null
  caption: string | null
  likes_count: number
  comments_count: number
  created_at: string
  user?: {
    id: string
    username: string
    profile_image: string | null
  }
  is_liked?: boolean
  is_saved?: boolean
}

function formatCount(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return n.toString()
}

function formatVideoTime(seconds: number) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function ReelCard({
  reel,
  isMuted,
  isCurrent,
  onLike,
  onToggleMute,
}: {
  reel: Reel
  isMuted: boolean
  isCurrent: boolean
  onLike: (id: string, isLiked: boolean) => void
  onToggleMute: (id: string) => void
}) {
  const { user, isAuthenticated, setAuthView } = useAuthStore()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [showControls, setShowControls] = useState(true)
  const [showHeart, setShowHeart] = useState(false)
  const lastTapRef = useRef<number>(0)
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const progressRef = useRef<HTMLDivElement>(null)

  // Auto-play current reel, pause others
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (isCurrent) {
      video.play().catch(() => {})
    } else {
      video.pause()
    }
  }, [isCurrent])

  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    }
  }, [])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      video.play()
      setIsPlaying(true)
    } else {
      video.pause()
      setIsPlaying(false)
    }
  }, [])

  const handleTap = useCallback(() => {
    const now = Date.now()
    const timeSinceLastTap = now - lastTapRef.current

    if (timeSinceLastTap < 300) {
      // Double tap - like
      if (isAuthenticated) {
        if (!reel.is_liked) {
          onLike(reel.id, false)
        }
      } else {
        setAuthView('login')
        return
      }
      setShowHeart(true)
      setTimeout(() => setShowHeart(false), 800)
      lastTapRef.current = 0
    } else {
      // Single tap - toggle controls / play pause
      lastTapRef.current = now
      if (showControls) {
        togglePlay()
      }
      setShowControls(prev => !prev)
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
      if (isPlaying && showControls) {
        controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 3000)
      }
    }
  }, [reel.id, reel.is_liked, onLike, isPlaying, showControls, togglePlay, isAuthenticated, setAuthView])

  const handleProgressClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation()
    const video = videoRef.current
    const bar = progressRef.current
    if (!video || !bar) return
    const rect = bar.getBoundingClientRect()
    const pos = (e.clientX - rect.left) / rect.width
    video.currentTime = pos * video.duration
  }, [])

  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    setCurrentTime(video.currentTime)
    setProgress(video.duration ? (video.currentTime / video.duration) * 100 : 0)
  }, [])

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    setDuration(video.duration)
  }, [])

  const handleVideoEnd = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    // Loop the video
    video.currentTime = 0
    video.play().catch(() => {})
  }, [])

  const handleMuteClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    onToggleMute(reel.id)
  }, [reel.id, onToggleMute])

  return (
    <div className="h-screen snap-start relative bg-black flex items-center justify-center select-none">
      {reel.media_url && (
        <video
          ref={videoRef}
          src={reel.media_url}
          loop
          muted={isMuted}
          playsInline
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleVideoEnd}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="w-full h-full object-contain"
        />
      )}

      {/* Top gradient + Close button */}
      <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-black/50 via-transparent to-transparent pt-3 pb-10 px-3 z-10 pointer-events-none">
        <div className="flex items-center justify-between pointer-events-auto">
          <button onClick={() => useAppStore.getState().navigateTo('home')} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
          <span className="text-white font-bold text-base">Shorts</span>
          <div className="w-10" />
        </div>
      </div>

      {/* Bottom gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

      {/* Play/Pause overlay when paused */}
      <AnimatePresence>
        {showControls && !isPlaying && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
          >
            <div className="w-16 h-16 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
              <svg className="w-8 h-8 text-white ml-1" viewBox="0 0 24 24" fill="white">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Double-tap Heart Animation */}
      <AnimatePresence>
        {showHeart && (
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.2 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-20"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: [0, 1.2, 1] }}
              transition={{ duration: 0.4, times: [0, 0.6, 1] }}
            >
              <svg className="w-24 h-24 drop-shadow-lg" viewBox="0 0 24 24" fill="white" stroke="white" strokeWidth={0.5}>
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tap area for double-tap */}
      <div className="absolute inset-0 z-5" onClick={handleTap} />

      {/* Custom Native Video Controls */}
      <AnimatePresence>
        {showControls && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent pt-10 pb-3 px-3 z-10"
            onClick={e => e.stopPropagation()}
          >
            {/* Progress Bar */}
            <div
              ref={progressRef}
              className="w-full h-1 bg-white/30 rounded-full cursor-pointer mb-2 group"
              onClick={handleProgressClick}
            >
              <div
                className="h-full bg-white rounded-full relative"
                style={{ width: `${progress}%` }}
              >
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-md" />
              </div>
            </div>
            
            {/* Controls Row */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button onClick={togglePlay} className="p-1 hover:scale-110 transition-transform">
                  {isPlaying ? (
                    <svg className="w-5 h-5 text-white" fill="white" viewBox="0 0 24 24">
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5 text-white ml-0.5" fill="white" viewBox="0 0 24 24">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                  )}
                </button>
                <span className="text-white text-xs font-medium tabular-nums">
                  {formatVideoTime(currentTime)} / {formatVideoTime(duration)}
                </span>
              </div>
              <button onClick={handleMuteClick} className="p-1 hover:scale-110 transition-transform">
                {isMuted ? (
                  <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75L19.5 12m0 0l2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
                  </svg>
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right Actions */}
      <div className="absolute right-3 bottom-24 flex flex-col items-center gap-5 z-10">
        <motion.button
          whileTap={{ scale: 0.8 }}
          onClick={(e) => { e.stopPropagation(); onLike(reel.id, !!reel.is_liked) }}
          className="flex flex-col items-center gap-1"
        >
          <HeartIcon filled={!!reel.is_liked} className={`w-7 h-7 ${reel.is_liked ? 'text-red-500' : 'text-white'}`} />
          <span className="text-white text-xs">{formatCount(reel.likes_count)}</span>
        </motion.button>
        <div className="flex flex-col items-center gap-1">
          <CommentIcon className="w-7 h-7 text-white" />
          <span className="text-white text-xs">{formatCount(reel.comments_count)}</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <ShareIcon className="w-7 h-7 text-white" />
          <span className="text-white text-xs">Share</span>
        </div>
      </div>

      {/* Bottom Info */}
      <div className="absolute bottom-6 left-3 right-16 z-10">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-full bg-neutral-700 overflow-hidden">
            {reel.user?.profile_image ? (
              <img src={reel.user.profile_image} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-[10px] text-white">{reel.user?.username?.[0]?.toUpperCase()}</span>
              </div>
            )}
          </div>
          <span className="text-white text-sm font-semibold">{reel.user?.username}</span>
        </div>
        {reel.caption && (
          <p className="text-white/80 text-xs line-clamp-2">{reel.caption}</p>
        )}
      </div>
    </div>
  )
}

export function ReelsScreen() {
  const { user, isAuthenticated, setAuthView } = useAuthStore()
  const { selectedPostId, navigateTo } = useAppStore()
  const [reels, setReels] = useState<Reel[]>([])
  const [loading, setLoading] = useState(true)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [mutedReels, setMutedReels] = useState<Set<string>>(new Set())
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchReels()
  }, [])

  const fetchReels = async () => {
    try {
      const userId = user?.id || ''
      const res = await fetch(`/api/posts?type=video&limit=20&userId=${userId}`)
      const data = await res.json()
      if (res.ok) {
        const fetchedReels = data.posts || []
        setReels(fetchedReels)

        // If navigated here with a specific postId, find and scroll to it
        if (selectedPostId) {
          const targetIndex = fetchedReels.findIndex((r: Reel) => r.id === selectedPostId)
          if (targetIndex >= 0) {
            setCurrentIndex(targetIndex)
            // Scroll to the target reel after render
            setTimeout(() => {
              if (containerRef.current) {
                const itemHeight = containerRef.current.clientHeight
                containerRef.current.scrollTop = targetIndex * itemHeight
              }
            }, 100)
          }
          // Clear selectedPostId so it doesn't persist on next visit
          navigateTo('reels')
        }
      }
    } catch (err) {
      console.error('Fetch reels error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleLike = async (reelId: string, isLiked: boolean) => {
    if (!isAuthenticated) { setAuthView('login'); return }
    setReels(prev => prev.map(r =>
      r.id === reelId
        ? { ...r, is_liked: !isLiked, likes_count: isLiked ? r.likes_count - 1 : r.likes_count + 1 }
        : r
    ))
    try {
      await fetch('/api/likes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user!.id, post_id: reelId }),
      })
    } catch (err) {}
  }

  const toggleMute = (reelId: string) => {
    setMutedReels(prev => {
      const next = new Set(prev)
      if (next.has(reelId)) {
        next.delete(reelId)
      } else {
        next.add(reelId)
      }
      return next
    })
  }

  const handleScroll = () => {
    if (!containerRef.current) return
    const scrollTop = containerRef.current.scrollTop
    const itemHeight = containerRef.current.clientHeight
    const newIndex = Math.round(scrollTop / itemHeight)
    if (newIndex !== currentIndex) setCurrentIndex(newIndex)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-2 border-neutral-200 border-t-black rounded-full animate-spin" />
      </div>
    )
  }

  if (reels.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col items-center justify-center h-screen p-6 text-center"
      >
        <div className="w-20 h-20 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
          <svg className="w-10 h-10 text-neutral-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
            <rect x="2" y="2" width="20" height="20" rx="4"/>
            <polygon points="10 8 16 12 10 16"/>
          </svg>
        </div>
        <h3 className="font-semibold text-lg mb-1">No shorts yet</h3>
        <p className="text-sm text-neutral-400">Upload a video to see it here</p>
      </motion.div>
    )
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="h-screen overflow-y-auto snap-y snap-mandatory"
      style={{ scrollbarWidth: 'none' }}
    >
      {reels.map((reel, index) => (
        <ReelCard
          key={reel.id}
          reel={reel}
          isMuted={mutedReels.has(reel.id) || index !== currentIndex}
          isCurrent={index === currentIndex}
          onLike={handleLike}
          onToggleMute={toggleMute}
        />
      ))}
    </div>
  )
}
