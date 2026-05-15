'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'

// ─── Types ─────────────────────────────────────────────────
interface Note {
  id: string
  user_id: string
  content: string
  background_color: string
  music_title: string | null
  music_artist: string | null
  music_url: string | null
  music_video_id: string | null
  music_thumbnail: string | null
  font_style: string
  animation_type: string
  expires_at: string
  created_at: string
  user?: { id: string; username: string; profile_image: string | null }
  reply_count?: number
}

interface NoteReply {
  id: string
  note_id: string
  user_id: string
  reply_text: string
  created_at: string
  user?: { id: string; username: string; profile_image: string | null }
}

interface MusicTrack {
  id: string
  title: string
  channel: string
  thumbnail: string
}

// ─── Gradient Palette ──────────────────────────────────────
const NOTE_GRADIENTS = [
  { id: 'midnight', colors: ['#0f0c29', '#302b63'], label: 'Midnight' },
  { id: 'dark-ocean', colors: ['#0f2027', '#203a43'], label: 'Dark Ocean' },
  { id: 'plum', colors: ['#3a1c71', '#d76d77'], label: 'Plum' },
  { id: 'sunset', colors: ['#e94560', '#f39c12'], label: 'Sunset' },
  { id: 'forest', colors: ['#0f3443', '#34e89e'], label: 'Forest' },
  { id: 'lavender', colors: ['#6c5ce7', '#a29bfe'], label: 'Lavender' },
  { id: 'fire', colors: ['#f12711', '#f5af19'], label: 'Fire' },
  { id: 'arctic', colors: ['#2193b0', '#6dd5ed'], label: 'Arctic' },
  { id: 'noir', colors: ['#000000', '#434343'], label: 'Noir' },
  { id: 'rose', colors: ['#ee9ca7', '#ffdde1'], label: 'Rose' },
]

function getGradientStyle(gradientId: string): React.CSSProperties {
  const g = NOTE_GRADIENTS.find(gr => gr.id === gradientId)
  if (g) {
    return {
      background: `linear-gradient(135deg, ${g.colors[0]} 0%, ${g.colors[1]} 100%)`,
    }
  }
  return { backgroundColor: gradientId || '#000000' }
}

function getGradientColors(gradientId: string): string[] {
  const g = NOTE_GRADIENTS.find(gr => gr.id === gradientId)
  if (g) return g.colors
  return [gradientId || '#000000', gradientId || '#000000']
}

function isGradientLight(gradientId: string): boolean {
  const colors = getGradientColors(gradientId)
  return isLightColor(colors[1])
}

const FONT_STYLES = [
  { id: 'normal', label: 'Normal', class: '', preview: 'Aa' },
  { id: 'serif', label: 'Serif', class: 'font-serif', preview: 'Aa' },
  { id: 'mono', label: 'Mono', class: 'font-mono', preview: 'Aa' },
  { id: 'bold', label: 'Bold', class: 'font-black', preview: 'Aa' },
  { id: 'italic', label: 'Italic', class: 'italic', preview: 'Aa' },
  { id: 'cursive', label: 'Cursive', class: '', preview: 'Aa', style: { fontFamily: 'cursive' } },
]

const ANIMATION_TYPES = [
  { id: 'none', label: 'None', icon: '⏸' },
  { id: 'fade', label: 'Fade', icon: '🌫' },
  { id: 'slide', label: 'Slide', icon: '↔' },
  { id: 'bounce', label: 'Bounce', icon: '⬆' },
  { id: 'pulse', label: 'Pulse', icon: '💓' },
  { id: 'glow', label: 'Glow', icon: '✨' },
]

// ─── YouTube IFrame API Player ─────────────────────────────
let ytApiLoaded = false
let ytApiLoadPromise: Promise<void> | null = null

function loadYouTubeAPI(): Promise<void> {
  if (ytApiLoaded) return Promise.resolve()
  if (ytApiLoadPromise) return ytApiLoadPromise

  ytApiLoadPromise = new Promise<void>((resolve) => {
    // @ts-expect-error YT callback
    window.onYouTubeIframeAPIReady = () => {
      ytApiLoaded = true
      resolve()
    }
    const tag = document.createElement('script')
    tag.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(tag)
    setTimeout(() => {
      ytApiLoaded = true
      resolve()
    }, 3000)
  })

  return ytApiLoadPromise
}

function YouTubeAudioPlayer({
  videoId,
  playing,
  volume = 0.3,
  startTime = 0,
  onEnd,
}: {
  videoId: string | null
  playing: boolean
  volume?: number
  startTime?: number
  onEnd?: () => void
}) {
  const playerRef = useRef<any>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const isReadyRef = useRef(false)

  useEffect(() => {
    if (!videoId) return

    let mounted = true

    loadYouTubeAPI().then(() => {
      if (!mounted || !containerRef.current) return

      if (playerRef.current) {
        try { playerRef.current.destroy() } catch {}
        playerRef.current = null
      }

      const playerId = `yt-player-${videoId}-${Date.now()}`
      const playerDiv = document.createElement('div')
      playerDiv.id = playerId
      playerDiv.style.width = '1px'
      playerDiv.style.height = '1px'
      containerRef.current.appendChild(playerDiv)

      try {
        // @ts-expect-error YT global
        playerRef.current = new window.YT.Player(playerId, {
          videoId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            start: startTime,
          },
          events: {
            onReady: () => {
              isReadyRef.current = true
              if (playing && playerRef.current) {
                try {
                  playerRef.current.setVolume(volume * 100)
                  playerRef.current.playVideo()
                } catch {}
              }
            },
            onStateChange: (event: any) => {
              if (event.data === 0 && onEnd) {
                onEnd()
              }
            },
          },
        })
      } catch {
        // YT not available yet
      }
    })

    return () => {
      mounted = false
      if (playerRef.current) {
        try { playerRef.current.destroy() } catch {}
        playerRef.current = null
      }
      isReadyRef.current = false
    }
  }, [videoId, startTime])

  useEffect(() => {
    if (!playerRef.current || !isReadyRef.current) return
    try {
      playerRef.current.setVolume(volume * 100)
      if (playing) {
        playerRef.current.playVideo()
      } else {
        playerRef.current.pauseVideo()
      }
    } catch {}
  }, [playing, volume])

  return (
    <div
      ref={containerRef}
      className="fixed"
      style={{ left: '-9999px', top: '-9999px', width: 0, height: 0, overflow: 'hidden' }}
      aria-hidden="true"
    />
  )
}

// ─── Animated Equalizer ────────────────────────────────────
function AnimatedEqualizer({
  active = true,
  barCount = 5,
  color = 'white',
  size = 'sm',
}: {
  active?: boolean
  barCount?: number
  color?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const heights = size === 'sm' ? [3, 10] : size === 'md' ? [4, 16] : [6, 22]
  const widths = size === 'sm' ? 'w-[2px]' : size === 'md' ? 'w-[3px]' : 'w-[3px]'
  const gap = size === 'sm' ? 'gap-[2px]' : size === 'md' ? 'gap-[3px]' : 'gap-[2px]'

  return (
    <div className={`flex ${gap} items-end`}>
      {Array.from({ length: barCount }).map((_, i) => (
        <motion.div
          key={i}
          animate={active ? {
            height: [heights[0], heights[1] - Math.random() * 4, heights[0]],
          } : { height: heights[0] }}
          transition={{
            duration: 0.4 + Math.random() * 0.4,
            repeat: Infinity,
            repeatType: 'reverse',
            delay: i * 0.08,
          }}
          className={`${widths} rounded-full`}
          style={{
            backgroundColor: color === 'white' ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.6)',
            height: heights[0],
          }}
        />
      ))}
    </div>
  )
}

// ─── Note Animation Wrapper ────────────────────────────────
function NoteAnimation({ type, children }: { type: string; children: React.ReactNode }) {
  switch (type) {
    case 'fade':
      return (
        <motion.div animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 3, repeat: Infinity }}>
          {children}
        </motion.div>
      )
    case 'slide':
      return (
        <motion.div animate={{ x: [-5, 5, -5] }} transition={{ duration: 4, repeat: Infinity }}>
          {children}
        </motion.div>
      )
    case 'bounce':
      return (
        <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 2, repeat: Infinity, type: 'spring' }}>
          {children}
        </motion.div>
      )
    case 'pulse':
      return (
        <motion.div animate={{ scale: [1, 1.03, 1] }} transition={{ duration: 2, repeat: Infinity }}>
          {children}
        </motion.div>
      )
    case 'glow':
      return (
        <motion.div
          animate={{
            boxShadow: [
              '0 0 10px rgba(255,255,255,0.1)',
              '0 0 30px rgba(255,255,255,0.4)',
              '0 0 10px rgba(255,255,255,0.1)',
            ],
          }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          {children}
        </motion.div>
      )
    default:
      return <>{children}</>
  }
}

// ─── Music Chip (Inline) ───────────────────────────────────
function MusicChip({
  title,
  artist,
  isPlaying = false,
  onClick,
}: {
  title: string
  artist?: string | null
  isPlaying?: boolean
  onClick?: () => void
}) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      className="flex items-center gap-2 bg-white/15 backdrop-blur-md rounded-full px-3 py-1.5 border border-white/10 hover:bg-white/20 transition-colors"
    >
      <AnimatedEqualizer active={isPlaying} barCount={4} size="sm" color="white" />
      <div className="flex-1 min-w-0">
        <p className="text-white text-xs font-medium truncate">{title}</p>
        {artist && (
          <p className="text-white/50 text-[10px] truncate">{artist}</p>
        )}
      </div>
    </motion.button>
  )
}

// ─── Note Full Screen Viewer ───────────────────────────────
function NoteViewer({
  notes,
  initialIndex,
  onClose,
  onReply,
}: {
  notes: Note[]
  initialIndex: number
  onClose: () => void
  onReply: (noteId: string, text: string, noteOwnerId: string) => Promise<boolean>
}) {
  const { user } = useAuthStore()
  const { globalAudioMuted } = useAppStore()
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  const [replies, setReplies] = useState<NoteReply[]>([])
  const [replyText, setReplyText] = useState('')
  const [loadingReplies, setLoadingReplies] = useState(false)
  const [isPlaying, setIsPlaying] = useState(true)
  const [showReplies, setShowReplies] = useState(false)
  const [replySent, setReplySent] = useState(false)
  const [sendingReply, setSendingReply] = useState(false)
  const [shareToast, setShareToast] = useState<string | null>(null)
  const touchStartX = useRef<number>(0)
  const [direction, setDirection] = useState(0)

  const currentNote = notes[currentIndex]

  // Respect global mute: don't auto-play when muted
  useEffect(() => {
    if (globalAudioMuted) {
      setIsPlaying(false)
    }
  }, [globalAudioMuted])

  useEffect(() => {
    if (!currentNote) return
    fetchReplies(currentNote.id)
    // Only auto-play if not globally muted
    setIsPlaying(!globalAudioMuted)
    setShowReplies(false)
    setReplySent(false)
  }, [currentNote?.id, globalAudioMuted])

  const fetchReplies = async (noteId: string) => {
    setLoadingReplies(true)
    try {
      const res = await fetch(`/api/notes?noteId=${noteId}`)
      const data = await res.json()
      if (res.ok) setReplies(data.replies || [])
    } catch {} finally {
      setLoadingReplies(false)
    }
  }

  const handleReply = async () => {
    if (!replyText.trim() || !currentNote || sendingReply) return
    setSendingReply(true)
    const replyContent = replyText.trim()

    // Optimistically add to UI
    const tempReply: NoteReply = {
      id: `temp-${Date.now()}`,
      note_id: currentNote.id,
      user_id: user?.id || '',
      reply_text: replyContent,
      created_at: new Date().toISOString(),
      user: { id: user?.id || '', username: user?.username || '', profile_image: user?.profile_image || null }
    }
    setReplies(prev => [...prev, tempReply])
    setReplyText('')

    try {
      const success = await onReply(currentNote.id, replyContent, currentNote.user_id)
      if (success) {
        setReplySent(true)
        setTimeout(() => setReplySent(false), 2500)
      }
    } catch {
      // Remove optimistic reply on error
      setReplies(prev => prev.filter(r => r.id !== tempReply.id))
      setReplyText(replyContent)
    } finally {
      setSendingReply(false)
    }
  }

  const handleShare = async () => {
    if (!currentNote) return
    const shareTitle = `Note from ${currentNote.user?.username || 'Nexus'}`
    const shareText = currentNote.content

    try {
      if (navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: shareText,
        })
        setShareToast('Shared!')
        setTimeout(() => setShareToast(null), 2000)
      } else {
        // Fallback: copy to clipboard
        await navigator.clipboard.writeText(shareText)
        setShareToast('Copied to clipboard!')
        setTimeout(() => setShareToast(null), 2000)
      }
    } catch (err: any) {
      // User cancelled share or clipboard failed
      if (err?.name === 'AbortError') return
      // Try clipboard as last resort
      try {
        await navigator.clipboard.writeText(shareText)
        setShareToast('Copied to clipboard!')
        setTimeout(() => setShareToast(null), 2000)
      } catch {
        setShareToast('Could not share')
        setTimeout(() => setShareToast(null), 2000)
      }
    }
  }

  const goToIndex = (newIndex: number, dir: number) => {
    if (newIndex < 0 || newIndex >= notes.length) return
    setDirection(dir)
    setCurrentIndex(newIndex)
  }

  const handleSwipeStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX
  }

  const handleSwipeEnd = (e: React.TouchEvent) => {
    const delta = e.changedTouches[0].clientX - touchStartX.current
    if (delta < -60) {
      goToIndex(currentIndex + 1, 1)
    } else if (delta > 60) {
      goToIndex(currentIndex - 1, -1)
    }
  }

  if (!currentNote) return null

  const fontClass = FONT_STYLES.find(f => f.id === currentNote.font_style)?.class || ''
  const fontStyle: React.CSSProperties = FONT_STYLES.find(f => f.id === currentNote.font_style)?.style || {}
  const textColor = isGradientLight(currentNote.background_color) ? 'text-black' : 'text-white'
  const subtextColor = isGradientLight(currentNote.background_color) ? 'text-black/60' : 'text-white/60'

  const slideVariants = {
    enter: (dir: number) => ({ x: dir > 0 ? 300 : -300, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (dir: number) => ({ x: dir > 0 ? -300 : 300, opacity: 0 }),
  }

  // Respect global mute for YouTube player
  const effectivePlaying = isPlaying && !globalAudioMuted && !!currentNote.music_video_id

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] flex flex-col select-none"
      onTouchStart={handleSwipeStart}
      onTouchEnd={handleSwipeEnd}
    >
      {/* Background */}
      <div className="absolute inset-0" style={getGradientStyle(currentNote.background_color)} />

      {/* Subtle grain overlay */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
      }} />

      {/* YouTube audio player - respects global mute */}
      <YouTubeAudioPlayer
        videoId={currentNote.music_video_id}
        playing={effectivePlaying}
        volume={0.3}
        onEnd={() => setIsPlaying(false)}
      />

      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-20 w-9 h-9 bg-black/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 hover:bg-black/30 transition-colors"
      >
        <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>

      {/* Music play/pause toggle */}
      {currentNote.music_video_id && (
        <button
          onClick={() => setIsPlaying(!isPlaying)}
          className="absolute top-4 left-4 z-20 w-9 h-9 bg-black/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 hover:bg-black/30 transition-colors"
        >
          {globalAudioMuted ? (
            <svg className="w-4 h-4 text-white/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75L19.5 12m0 0l2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
            </svg>
          ) : isPlaying ? (
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
      )}

      {/* Global mute indicator */}
      {globalAudioMuted && currentNote.music_video_id && (
        <div className="absolute top-14 left-4 z-20 bg-black/30 backdrop-blur-md rounded-lg px-2.5 py-1 border border-white/10">
          <span className="text-white/60 text-[10px]">Audio muted</span>
        </div>
      )}

      {/* Progress dots */}
      {notes.length > 1 && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex gap-1.5 justify-center">
          {notes.map((_, i) => (
            <motion.div
              key={i}
              animate={{
                width: i === currentIndex ? 20 : 6,
                backgroundColor: i === currentIndex ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.25)',
              }}
              className="h-[3px] rounded-full"
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            />
          ))}
        </div>
      )}

      {/* Note content */}
      <AnimatePresence mode="wait" custom={direction}>
        <motion.div
          key={currentNote.id}
          custom={direction}
          variants={slideVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="flex-1 flex flex-col items-center justify-center px-10 pt-20 pb-4 relative z-10"
        >
          {/* User info pill */}
          <div className="flex items-center gap-2.5 mb-8 bg-white/10 backdrop-blur-md rounded-full px-3.5 py-1.5 border border-white/10">
            <div className="w-7 h-7 rounded-full bg-white/20 overflow-hidden ring-1 ring-white/20">
              {currentNote.user?.profile_image ? (
                <img src={currentNote.user.profile_image} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <span className="text-[10px] text-white/70 font-medium">{currentNote.user?.username?.[0]?.toUpperCase()}</span>
                </div>
              )}
            </div>
            <span className={`text-sm font-semibold ${textColor}`}>{currentNote.user?.username}</span>
            {currentNote.reply_count && currentNote.reply_count > 0 && (
              <span className={`text-xs ${subtextColor}`}>
                · {currentNote.reply_count} {currentNote.reply_count === 1 ? 'reply' : 'replies'}
              </span>
            )}
          </div>

          {/* Note text with animation */}
          <NoteAnimation type={currentNote.animation_type}>
            <p
              className={`text-2xl md:text-3xl font-medium text-center leading-relaxed max-w-md ${fontClass} ${textColor}`}
              style={fontStyle}
            >
              {currentNote.content}
            </p>
          </NoteAnimation>

          {/* Music indicator */}
          {currentNote.music_title && (
            <div className="mt-8">
              <MusicChip
                title={currentNote.music_title}
                artist={currentNote.music_artist}
                isPlaying={effectivePlaying}
                onClick={() => {
                  if (globalAudioMuted) return
                  if (currentNote.music_url) {
                    window.open(currentNote.music_url, '_blank', 'noopener')
                  }
                }}
              />
            </div>
          )}

          {/* Large equalizer visualization */}
          {currentNote.music_video_id && effectivePlaying && (
            <div className="mt-6 opacity-40">
              <AnimatedEqualizer active={effectivePlaying} barCount={20} size="lg" color="white" />
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Swipe navigation arrows (desktop) */}
      {notes.length > 1 && (
        <>
          {currentIndex > 0 && (
            <button
              onClick={() => goToIndex(currentIndex - 1, -1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 bg-black/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 hidden md:flex hover:bg-black/30 transition-colors"
            >
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}
          {currentIndex < notes.length - 1 && (
            <button
              onClick={() => goToIndex(currentIndex + 1, 1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-10 h-10 bg-black/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 hidden md:flex hover:bg-black/30 transition-colors"
            >
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </>
      )}

      {/* Reply confirmation toast */}
      <AnimatePresence>
        {replySent && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 bg-white/20 backdrop-blur-xl rounded-full px-4 py-2 border border-white/20"
          >
            <span className="text-white text-xs font-medium">Reply sent ✨</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share feedback toast */}
      <AnimatePresence>
        {shareToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 bg-white/20 backdrop-blur-xl rounded-full px-4 py-2 border border-white/20"
          >
            <span className="text-white text-xs font-medium">{shareToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom action bar: Share + Reply */}
      <div className="relative z-10 flex justify-center gap-3 pb-2">
        {/* Share button - Facebook style */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={handleShare}
          className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-full px-4 py-2 border border-white/10 hover:bg-white/15 transition-colors"
        >
          <svg className={`w-4 h-4 ${textColor}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" />
          </svg>
          <span className={`text-xs font-medium ${textColor}`}>Share</span>
        </motion.button>

        {/* Reply toggle button */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => setShowReplies(!showReplies)}
          className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-full px-4 py-2 border border-white/10 hover:bg-white/15 transition-colors"
        >
          <svg className={`w-4 h-4 ${textColor}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span className={`text-xs font-medium ${textColor}`}>
            {replies.length > 0 ? `${replies.length} ${replies.length === 1 ? 'reply' : 'replies'}` : 'Reply'}
          </span>
          <motion.svg
            animate={{ rotate: showReplies ? 180 : 0 }}
            transition={{ duration: 0.2 }}
            className={`w-3 h-3 ${subtextColor}`}
            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </motion.svg>
        </motion.button>
      </div>

      {/* Sliding replies panel */}
      <AnimatePresence>
        {showReplies && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative z-10 max-h-[50vh] flex flex-col bg-black/40 backdrop-blur-xl border-t border-white/10"
          >
            <div className="px-4 pt-3 pb-1 flex items-center gap-2">
              <span className="text-white/40 text-xs">Replying to</span>
              <span className="text-white/80 text-xs font-semibold">{currentNote.user?.username}&apos;s note</span>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-2 max-h-[30vh]">
              {loadingReplies ? (
                <div className="flex justify-center py-4">
                  <div className="w-4 h-4 border border-white/30 border-t-white rounded-full animate-spin" />
                </div>
              ) : replies.length > 0 ? (
                <div className="space-y-3">
                  {replies.map((reply, idx) => (
                    <motion.div
                      key={reply.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="flex items-start gap-2.5"
                    >
                      <div className="w-7 h-7 rounded-full bg-white/15 overflow-hidden flex-shrink-0 ring-1 ring-white/10">
                        {reply.user?.profile_image ? (
                          <img src={reply.user.profile_image} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <span className="text-[9px] text-white/50">{reply.user?.username?.[0]?.toUpperCase()}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-white/80 text-xs font-semibold">{reply.user?.username}</span>
                        <p className="text-white/50 text-xs leading-relaxed">{reply.reply_text}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <p className="text-white/30 text-xs text-center py-4">No replies yet. Be the first!</p>
              )}
            </div>

            {/* Reply input */}
            <div className="px-4 pb-6 pt-2 border-t border-white/5">
              <div className="flex items-center gap-2">
                <input
                  value={replyText}
                  onChange={e => setReplyText(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !sendingReply && handleReply()}
                  placeholder={`Reply to ${currentNote.user?.username}...`}
                  className="flex-1 px-4 py-2.5 bg-white/10 backdrop-blur-sm rounded-full text-white text-sm placeholder:text-white/30 outline-none border border-white/10 focus:border-white/25 transition-colors"
                />
                <motion.button
                  whileTap={{ scale: 0.85 }}
                  onClick={handleReply}
                  disabled={!replyText.trim() || sendingReply}
                  className="p-2.5 bg-white/15 backdrop-blur-sm rounded-full disabled:opacity-20 transition-opacity border border-white/10"
                >
                  {sendingReply ? (
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  ) : (
                    <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <path d="M22 2L11 13" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M22 2L15 22L11 13L2 9L22 2Z" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// ─── Note Creation Dialog ──────────────────────────────────
function NoteCreateDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: () => void
}) {
  const { user } = useAuthStore()
  const { globalAudioMuted } = useAppStore()
  const [content, setContent] = useState('')
  const [gradientId, setGradientId] = useState('noir')
  const [fontStyle, setFontStyle] = useState('normal')
  const [animationType, setAnimationType] = useState('none')
  const [selectedMusic, setSelectedMusic] = useState<MusicTrack | null>(null)
  const [showMusicPicker, setShowMusicPicker] = useState(false)
  const [musicSearch, setMusicSearch] = useState('')
  const [musicResults, setMusicResults] = useState<MusicTrack[]>([])
  const [searching, setSearching] = useState(false)
  const [creating, setCreating] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [previewPlaying, setPreviewPlaying] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [createdContent, setCreatedContent] = useState('')
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const searchMusic = async (query: string) => {
    if (!query.trim()) { setMusicResults([]); return }
    setSearching(true)
    try {
      const res = await fetch(`/api/music?q=${encodeURIComponent(query)}`)
      const data = await res.json()
      if (res.ok) setMusicResults(data.songs || [])
    } catch {
      // Search failed silently
    } finally {
      setSearching(false)
    }
  }

  const debouncedSearch = (query: string) => {
    setMusicSearch(query)
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
    searchTimeoutRef.current = setTimeout(() => searchMusic(query), 300)
  }

  const handleCreate = async () => {
    // Validation
    if (!user) {
      setErrorMsg('Please sign in to create a note')
      return
    }
    if (!content.trim()) {
      setErrorMsg('Please write something in your note')
      return
    }
    if (content.trim().length < 2) {
      setErrorMsg('Your note is too short — write at least 2 characters')
      return
    }

    setErrorMsg('')
    setCreating(true)
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          content: content.trim(),
          background_color: gradientId,
          font_style: fontStyle,
          animation_type: animationType,
          music_title: selectedMusic?.title || null,
          music_artist: selectedMusic?.channel || null,
          music_url: selectedMusic ? `https://www.youtube.com/watch?v=${selectedMusic.id}` : null,
          music_video_id: selectedMusic?.id || null,
          music_thumbnail: selectedMusic?.thumbnail || null,
        }),
      })
      if (res.ok) {
        setCreatedContent(content.trim())
        setSuccessMsg('Note posted!')
        setTimeout(() => {
          onCreated()
          onClose()
        }, 1500)
      } else {
        const data = await res.json().catch(() => ({}))
        const serverMsg = data.error || ''
        if (serverMsg.includes('too long')) {
          setErrorMsg('Your note is too long. Try shortening it.')
        } else if (serverMsg.includes('unauthorized') || serverMsg.includes('sign in')) {
          setErrorMsg('Session expired. Please sign in again.')
        } else {
          setErrorMsg(serverMsg || 'Something went wrong. Please try again.')
        }
      }
    } catch {
      // More helpful network error message
      if (!navigator.onLine) {
        setErrorMsg('No internet connection. Check your network and retry.')
      } else {
        setErrorMsg('Could not reach the server. Please try again in a moment.')
      }
    } finally {
      setCreating(false)
    }
  }

  const handleShareCreated = async () => {
    const shareText = createdContent || content.trim()
    if (!shareText) return
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Note from ${user?.username || 'Nexus'}`,
          text: shareText,
        })
      } else {
        await navigator.clipboard.writeText(shareText)
        setSuccessMsg('Copied to clipboard!')
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return
      try {
        await navigator.clipboard.writeText(shareText)
        setSuccessMsg('Copied to clipboard!')
      } catch {
        // Silently fail
      }
    }
  }

  const fontObj = FONT_STYLES.find(f => f.id === fontStyle)
  const fontClass = fontObj?.class || ''
  const fontStyling: React.CSSProperties = fontObj?.style || {}
  const textColor = isGradientLight(gradientId) ? 'text-black' : 'text-white'

  // Respect global mute for preview
  const effectivePreviewPlaying = previewPlaying && !globalAudioMuted && !!selectedMusic?.id

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] flex flex-col bg-neutral-950"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-full transition-colors">
          <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <h2 className="font-semibold text-sm text-white">Create Note</h2>
        <button
          onClick={() => setShowPreview(!showPreview)}
          className="text-xs font-semibold text-white/50 hover:text-white transition-colors px-3 py-1.5 rounded-full hover:bg-white/10"
        >
          {showPreview ? 'Edit' : 'Preview'}
        </button>
      </div>

      {/* Success message overlay with share option */}
      <AnimatePresence>
        {successMsg && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-neutral-950/80 backdrop-blur-md"
          >
            <div className="text-center px-6">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.1 }}
                className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4"
              >
                <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </motion.div>
              <p className="text-white font-semibold text-lg mb-1">{successMsg}</p>
              {createdContent && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                >
                  <p className="text-white/40 text-xs mb-4">Share it with friends?</p>
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={handleShareCreated}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/15 rounded-full border border-white/10 transition-colors"
                  >
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" />
                    </svg>
                    <span className="text-white text-sm font-medium">Share Note</span>
                  </motion.button>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {showPreview ? (
          <motion.div
            key="preview"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="flex-1 flex flex-col items-center justify-center px-8"
            style={getGradientStyle(gradientId)}
          >
            <YouTubeAudioPlayer
              videoId={selectedMusic?.id || null}
              playing={effectivePreviewPlaying}
              volume={0.3}
            />

            <NoteAnimation type={animationType}>
              <p
                className={`text-2xl font-medium text-center leading-relaxed max-w-md ${fontClass} ${textColor}`}
                style={fontStyling}
              >
                {content || 'Your note here...'}
              </p>
            </NoteAnimation>
            {selectedMusic && (
              <div className="mt-8">
                <MusicChip
                  title={selectedMusic.title}
                  artist={selectedMusic.channel}
                  isPlaying={effectivePreviewPlaying}
                  onClick={() => { if (!globalAudioMuted) setPreviewPlaying(!previewPlaying) }}
                />
              </div>
            )}
            {globalAudioMuted && selectedMusic && (
              <p className="mt-3 text-white/30 text-xs">Audio is globally muted</p>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="flex-1 p-4 space-y-5 overflow-y-auto"
          >
            {/* Text input */}
            <div>
              <textarea
                value={content}
                onChange={e => { setContent(e.target.value.slice(0, 120)); setErrorMsg('') }}
                placeholder="What's on your mind?"
                rows={3}
                className={`w-full px-4 py-3.5 rounded-2xl border outline-none transition-all text-sm resize-none bg-white/5 text-white placeholder:text-white/30 focus:ring-1 ${
                  errorMsg && !content.trim()
                    ? 'border-red-500/50 focus:border-red-400 focus:ring-red-400/20'
                    : 'border-white/10 focus:border-white/25 focus:ring-white/20'
                }`}
              />
              <div className="flex justify-between items-center mt-1.5">
                {errorMsg && (
                  <motion.span
                    initial={{ opacity: 0, x: -5 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="text-xs text-red-400"
                  >
                    {errorMsg}
                  </motion.span>
                )}
                <span className={`text-xs ml-auto ${content.length > 100 ? 'text-amber-400' : 'text-white/30'}`}>
                  {content.length}/120
                </span>
              </div>
            </div>

            {/* Live mini preview */}
            {content.trim() && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl overflow-hidden h-28 flex items-center justify-center px-6 relative shadow-lg"
                style={getGradientStyle(gradientId)}
              >
                <p
                  className={`text-sm font-medium text-center leading-relaxed line-clamp-2 ${fontClass} ${textColor}`}
                  style={fontStyling}
                >
                  {content}
                </p>
                {selectedMusic && (
                  <div className="absolute bottom-2 right-2">
                    <AnimatedEqualizer active barCount={3} size="sm" color="white" />
                  </div>
                )}
              </motion.div>
            )}

            {/* Gradient picker */}
            <div>
              <p className="text-xs font-medium text-white/40 mb-2.5 uppercase tracking-wider">Background</p>
              <div className="flex gap-2.5 flex-wrap">
                {NOTE_GRADIENTS.map(gradient => (
                  <motion.button
                    key={gradient.id}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setGradientId(gradient.id)}
                    className={`w-11 h-11 rounded-xl transition-all ${
                      gradientId === gradient.id
                        ? 'ring-2 ring-white/60 ring-offset-2 ring-offset-neutral-950 scale-110'
                        : 'hover:scale-105'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${gradient.colors[0]} 0%, ${gradient.colors[1]} 100%)`,
                    }}
                    title={gradient.label}
                  >
                    {gradientId === gradient.id && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="w-full h-full flex items-center justify-center"
                      >
                        <svg className="w-4 h-4 text-white drop-shadow-md" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </motion.div>
                    )}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Font style */}
            <div>
              <p className="text-xs font-medium text-white/40 mb-2.5 uppercase tracking-wider">Font Style</p>
              <div className="flex gap-2 flex-wrap">
                {FONT_STYLES.map(font => (
                  <motion.button
                    key={font.id}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setFontStyle(font.id)}
                    className={`px-4 py-2.5 rounded-xl text-sm transition-all ${
                      fontStyle === font.id
                        ? 'bg-white text-neutral-950 shadow-lg'
                        : 'bg-white/5 text-white/60 hover:bg-white/10 border border-white/5'
                    } ${font.class}`}
                    style={font.style}
                  >
                    <span className="block text-base mb-0.5">{font.preview}</span>
                    <span className="block text-[10px] opacity-60">{font.label}</span>
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Animation */}
            <div>
              <p className="text-xs font-medium text-white/40 mb-2.5 uppercase tracking-wider">Animation</p>
              <div className="flex gap-2 flex-wrap">
                {ANIMATION_TYPES.map(anim => (
                  <motion.button
                    key={anim.id}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setAnimationType(anim.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs transition-all flex items-center gap-1.5 ${
                      animationType === anim.id
                        ? 'bg-white text-neutral-950 shadow-lg'
                        : 'bg-white/5 text-white/60 hover:bg-white/10 border border-white/5'
                    }`}
                  >
                    <span>{anim.icon}</span>
                    <span>{anim.label}</span>
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Music */}
            <div>
              <p className="text-xs font-medium text-white/40 mb-2.5 uppercase tracking-wider">Music</p>
              <button
                onClick={() => setShowMusicPicker(!showMusicPicker)}
                className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-white/10 hover:bg-white/5 transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center border border-white/5">
                  {selectedMusic ? (
                    <img src={selectedMusic.thumbnail} alt="" className="w-full h-full object-cover rounded-xl" />
                  ) : (
                    <svg className="w-5 h-5 text-white/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                    </svg>
                  )}
                </div>
                <div className="flex-1 text-left">
                  {selectedMusic ? (
                    <>
                      <p className="text-sm font-medium text-white truncate">{selectedMusic.title}</p>
                      <p className="text-xs text-white/30 truncate">{selectedMusic.channel}</p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-white/70">Add music</p>
                      <p className="text-xs text-white/25">Optional</p>
                    </>
                  )}
                </div>
                {selectedMusic && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={(e) => { e.stopPropagation(); setSelectedMusic(null); setPreviewPlaying(false) }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setSelectedMusic(null); setPreviewPlaying(false) } }}
                    className="p-1.5 hover:bg-white/10 rounded-full cursor-pointer"
                  >
                    <svg className="w-4 h-4 text-white/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </div>
                )}
              </button>

              <AnimatePresence>
                {showMusicPicker && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2 border border-white/10 rounded-2xl overflow-hidden bg-white/5">
                      <div className="p-3 border-b border-white/5">
                        <input
                          type="text"
                          value={musicSearch}
                          onChange={(e) => debouncedSearch(e.target.value)}
                          placeholder="Search songs..."
                          className="w-full px-3 py-2.5 rounded-xl bg-white/5 text-sm text-white outline-none focus:ring-1 focus:ring-white/20 placeholder:text-white/25 border border-white/5"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto">
                        {searching ? (
                          <div className="flex justify-center py-6">
                            <div className="w-5 h-5 border-2 border-white/10 border-t-white/50 rounded-full animate-spin" />
                          </div>
                        ) : musicResults.length === 0 ? (
                          <p className="text-center text-xs text-white/20 py-6">{musicSearch ? 'No songs found' : 'Search for a song'}</p>
                        ) : (
                          musicResults.map(song => (
                            <motion.button
                              key={song.id}
                              onClick={() => { setSelectedMusic(song); setShowMusicPicker(false) }}
                              whileTap={{ scale: 0.98 }}
                              className="w-full flex items-center gap-3 p-3 hover:bg-white/5 transition-colors text-left"
                            >
                              <img src={song.thumbnail} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-white truncate">{song.title}</p>
                                <p className="text-xs text-white/30 truncate">{song.channel}</p>
                              </div>
                              <div
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  if (!globalAudioMuted) {
                                    if (selectedMusic?.id === song.id) {
                                      setPreviewPlaying(!previewPlaying)
                                    } else {
                                      setSelectedMusic(song)
                                      setPreviewPlaying(true)
                                    }
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && !globalAudioMuted) {
                                    if (selectedMusic?.id === song.id) {
                                      setPreviewPlaying(!previewPlaying)
                                    } else {
                                      setSelectedMusic(song)
                                      setPreviewPlaying(true)
                                    }
                                  }
                                }}
                                className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
                              >
                                {selectedMusic?.id === song.id && previewPlaying && !globalAudioMuted ? (
                                  <svg className="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 24 24">
                                    <rect x="6" y="5" width="4" height="14" rx="1" />
                                    <rect x="14" y="5" width="4" height="14" rx="1" />
                                  </svg>
                                ) : (
                                  <svg className="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M8 5v14l11-7z" />
                                  </svg>
                                )}
                              </div>
                            </motion.button>
                          ))
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Submit */}
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={handleCreate}
              disabled={!content.trim() || creating}
              className="w-full py-4 bg-white text-neutral-950 rounded-2xl font-semibold text-sm disabled:opacity-20 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl active:shadow-md"
            >
              {creating ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-neutral-300 border-t-neutral-950 rounded-full animate-spin" />
                  Posting...
                </div>
              ) : 'Post Note'}
            </motion.button>

            <div className="h-4" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden YouTube player for music preview */}
      <YouTubeAudioPlayer
        videoId={selectedMusic?.id || null}
        playing={effectivePreviewPlaying && !showPreview}
        volume={0.3}
      />
    </motion.div>
  )
}

// ─── Helper ────────────────────────────────────────────────
function isLightColor(hex: string): boolean {
  const c = hex.replace('#', '')
  if (c.length !== 6) return false
  const r = parseInt(c.substring(0, 2), 16)
  const g = parseInt(c.substring(2, 4), 16)
  const b = parseInt(c.substring(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 > 128
}

// ─── Note Card for Strip (Facebook-style circular avatar) ──
function NoteStripCard({
  note,
  onClick,
}: {
  note: Note
  onClick: () => void
}) {
  const gradientColors = getGradientColors(note.background_color)

  return (
    <motion.button
      whileTap={{ scale: 0.93 }}
      whileHover={{ scale: 1.05 }}
      onClick={onClick}
      className="flex-shrink-0 flex flex-col items-center gap-1 snap-start group"
    >
      {/* Circular avatar with gradient ring (Facebook story style) */}
      <div
        className="w-[68px] h-[68px] rounded-full p-[3px] shadow-md group-hover:shadow-lg transition-shadow"
        style={{
          background: `linear-gradient(135deg, ${gradientColors[0]} 0%, ${gradientColors[1]} 100%)`,
        }}
      >
        <div className="w-full h-full rounded-full bg-white p-[2px] overflow-hidden">
          {note.user?.profile_image ? (
            <img
              src={note.user.profile_image}
              alt={`${note.user?.username || 'User'}'s note`}
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            <div className="w-full h-full rounded-full bg-neutral-100 flex items-center justify-center">
              <span className="text-lg font-semibold text-neutral-400">
                {note.user?.username?.[0]?.toUpperCase()}
              </span>
            </div>
          )}
        </div>
      </div>
      {/* Truncated content preview below avatar */}
      <p className="text-[10px] text-neutral-500 max-w-[68px] truncate font-medium text-center">
        {note.content.length > 12 ? note.content.slice(0, 12) + '...' : note.content}
      </p>
    </motion.button>
  )
}

// ─── Main Notes System Component ───────────────────────────
export function NotesSystem() {
  const { user } = useAuthStore()
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [viewingNoteIndex, setViewingNoteIndex] = useState<number | null>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const fetchNotes = useCallback(async () => {
    try {
      const res = await fetch('/api/notes')
      const data = await res.json()
      if (res.ok) setNotes(data.notes || [])
    } catch {} finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchNotes()
  }, [fetchNotes])

  const handleReply = async (noteId: string, text: string, noteOwnerId: string): Promise<boolean> => {
    if (!user) return false
    try {
      // 1. Save reply to note_replies table via /api/notes
      const replyRes = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reply', note_id: noteId, user_id: user.id, reply_text: text }),
      })

      if (!replyRes.ok) {
        console.error('Failed to save note reply')
        return false
      }

      // 2. Send a DM to the note owner via /api/messages with special format
      if (noteOwnerId !== user.id) {
        try {
          await fetch('/api/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sender_id: user.id,
              receiver_id: noteOwnerId,
              message: `📝 Replied to your note: "${text}"`,
              message_type: 'text',
            }),
          })
        } catch (msgErr) {
          // Message send failure shouldn't block the reply
          console.error('Failed to send DM for note reply:', msgErr)
        }
      }

      // 3. Success - confirmation is shown by NoteViewer
      return true
    } catch (err) {
      console.error('Reply error:', err)
      return false
    }
  }

  const otherNotes = notes.filter(n => n.user_id !== user?.id)

  return (
    <>
      {/* Notes horizontal strip - Facebook-style circular avatars */}
      <div className="py-3 border-b border-neutral-100 bg-white">
        <div
          ref={scrollContainerRef}
          className="flex items-center gap-4 px-4 overflow-x-auto scrollbar-hide snap-x snap-mandatory"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {/* Create Note - Facebook story creation style (your avatar with + badge) */}
          <motion.button
            whileTap={{ scale: 0.93 }}
            whileHover={{ scale: 1.05 }}
            onClick={() => setShowCreate(true)}
            className="flex-shrink-0 flex flex-col items-center gap-1 snap-start group"
          >
            <div className="relative w-[68px] h-[68px]">
              {/* Avatar circle with subtle border */}
              <div className="w-full h-full rounded-full bg-white p-[2px] shadow-md group-hover:shadow-lg transition-shadow border border-neutral-200">
                {user?.profile_image ? (
                  <img
                    src={user.profile_image}
                    alt="Create a note"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-neutral-100 flex items-center justify-center">
                    <span className="text-lg font-semibold text-neutral-400">
                      {user?.username?.[0]?.toUpperCase() || '?'}
                    </span>
                  </div>
                )}
              </div>
              {/* + badge overlaid at bottom-right */}
              <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white shadow-md flex items-center justify-center border border-neutral-100">
                <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                    <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </div>
              </div>
            </div>
            <span className="text-[10px] text-neutral-500 font-medium text-center">Create</span>
          </motion.button>

          {/* Other users' notes as circular avatars */}
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex-shrink-0 flex flex-col items-center gap-1 snap-start">
                <div className="w-[68px] h-[68px] rounded-full bg-neutral-100 animate-pulse" />
                <div className="w-10 h-2.5 bg-neutral-100 rounded animate-pulse" />
              </div>
            ))
          ) : otherNotes.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-3">
              <p className="text-xs text-neutral-300">No notes yet</p>
            </div>
          ) : (
            otherNotes.map((note, idx) => (
              <NoteStripCard
                key={note.id}
                note={note}
                onClick={() => setViewingNoteIndex(idx)}
              />
            ))
          )}
        </div>
      </div>

      {/* Note Create Dialog */}
      <AnimatePresence>
        {showCreate && (
          <NoteCreateDialog
            onClose={() => setShowCreate(false)}
            onCreated={fetchNotes}
          />
        )}
      </AnimatePresence>

      {/* Note Viewer */}
      <AnimatePresence>
        {viewingNoteIndex !== null && (
          <NoteViewer
            notes={otherNotes}
            initialIndex={viewingNoteIndex}
            onClose={() => setViewingNoteIndex(null)}
            onReply={handleReply}
          />
        )}
      </AnimatePresence>
    </>
  )
}
