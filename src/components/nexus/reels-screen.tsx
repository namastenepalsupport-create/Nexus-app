'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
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
}

function formatCount(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return n.toString()
}

export function ReelsScreen() {
  const { user, isAuthenticated, setAuthView } = useAuthStore()
  const [reels, setReels] = useState<Reel[]>([])
  const [loading, setLoading] = useState(true)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [mutedReels, setMutedReels] = useState<Set<string>>(new Set())
  const containerRef = useRef<HTMLDivElement>(null)
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map())

  useEffect(() => {
    fetchReels()
  }, [])

  const fetchReels = async () => {
    try {
      const userId = user?.id || ''
      const res = await fetch(`/api/posts?type=video&limit=20&userId=${userId}`)
      const data = await res.json()
      if (res.ok) setReels(data.posts || [])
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
      // Update the video element directly
      const videoEl = videoRefs.current.get(reelId)
      if (videoEl) {
        videoEl.muted = !next.has(reelId) ? false : true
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
      <div className="flex items-center justify-center min-h-[calc(100vh-8rem)]">
        <div className="w-8 h-8 border-2 border-neutral-200 border-t-black rounded-full animate-spin" />
      </div>
    )
  }

  if (reels.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] p-6 text-center"
      >
        <div className="w-20 h-20 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
          <svg className="w-10 h-10 text-neutral-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
            <rect x="2" y="2" width="20" height="20" rx="4"/>
            <polygon points="10 8 16 12 10 16"/>
          </svg>
        </div>
        <h3 className="font-semibold text-lg mb-1">No reels yet</h3>
        <p className="text-sm text-neutral-400">Upload a video to see it here</p>
      </motion.div>
    )
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="h-[calc(100vh-8rem)] overflow-y-auto snap-y snap-mandatory"
      style={{ scrollbarWidth: 'none' }}
    >
      {reels.map((reel, index) => {
        const isMuted = mutedReels.has(reel.id)
        return (
          <div key={reel.id} className="h-[calc(100vh-8rem)] snap-start relative bg-black flex items-center justify-center">
            {reel.media_url && (
              <video
                ref={el => { if (el) videoRefs.current.set(reel.id, el) }}
                src={reel.media_url}
                loop
                muted={isMuted || index !== currentIndex}
                autoPlay={index === currentIndex}
                playsInline
                className="w-full h-full object-contain"
              />
            )}

            {/* Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

            {/* Per-video Mute/Unmute Button */}
            <button
              onClick={() => toggleMute(reel.id)}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center hover:bg-black/60 transition-colors z-20"
            >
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

            {/* Right Actions */}
            <div className="absolute right-3 bottom-20 flex flex-col items-center gap-5">
              <motion.button
                whileTap={{ scale: 0.8 }}
                onClick={() => handleLike(reel.id, !!reel.is_liked)}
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
            <div className="absolute bottom-4 left-3 right-16">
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
      })}
    </div>
  )
}
