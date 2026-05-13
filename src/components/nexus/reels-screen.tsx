'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { HeartIcon, CommentIcon, ShareIcon, BookmarkIcon, NexusLogo } from './nexus-icons'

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
  const { user, isAuthenticated } = useAuthStore()
  const { setShowAuth } = useAppStore()
  const [reels, setReels] = useState<Reel[]>([])
  const [loading, setLoading] = useState(true)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [songs, setSongs] = useState<any[]>([])
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchReels()
    fetchMusic()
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

  const fetchMusic = async () => {
    try {
      const res = await fetch('/api/music?q=nepali+song')
      const data = await res.json()
      if (res.ok) setSongs(data.songs || [])
    } catch (err) {
      console.error('Fetch music error:', err)
    }
  }

  const handleLike = async (reelId: string, isLiked: boolean) => {
    if (!isAuthenticated) { setShowAuth(true, 'login'); return }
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
        
        {/* Music Suggestions */}
        {songs.length > 0 && (
          <div className="mt-8 w-full">
            <h4 className="text-sm font-semibold mb-3 text-left">Trending Music</h4>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {songs.slice(0, 5).map((song: any) => (
                <div key={song.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-neutral-50 transition-colors">
                  <img src={song.thumbnail} alt="" className="w-12 h-12 rounded-lg object-cover" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{song.title}</p>
                    <p className="text-xs text-neutral-400 truncate">{song.channel}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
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
      {reels.map((reel, index) => (
        <div key={reel.id} className="h-[calc(100vh-8rem)] snap-start relative bg-black flex items-center justify-center">
          {reel.media_url && (
            <video
              src={reel.media_url}
              loop
              muted={index !== currentIndex}
              autoPlay={index === currentIndex}
              playsInline
              className="w-full h-full object-contain"
            />
          )}

          {/* Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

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
      ))}

      {/* Music Bar */}
      {songs.length > 0 && (
        <div className="snap-start bg-white p-4">
          <h4 className="text-sm font-semibold mb-3">Trending Music</h4>
          <div className="space-y-2">
            {songs.slice(0, 8).map((song: any) => (
              <a
                key={song.id}
                href={`https://www.youtube.com/watch?v=${song.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-2 rounded-xl hover:bg-neutral-50 transition-colors"
              >
                <img src={song.thumbnail} alt="" className="w-12 h-12 rounded-lg object-cover" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{song.title}</p>
                  <p className="text-xs text-neutral-400 truncate">{song.channel}</p>
                </div>
                <svg className="w-5 h-5 text-neutral-400 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5 3 19 12 5 21 5 3"/>
                </svg>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
