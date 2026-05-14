'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
interface MusicTrack {
  id: string
  title: string
  channel: string
  thumbnail: string
}

interface MusicPickerProps {
  onSelect: (track: MusicTrack & { effect?: string; startTime?: number }) => void
  onClose: () => void
  selectedTrack?: MusicTrack | null
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */
const GENRE_TABS = [
  { key: 'foryou', label: 'For You', query: 'nepali song trending' },
  { key: 'trending', label: 'Trending', query: 'bollywood song trending' },
  { key: 'nepali', label: 'Nepali', query: 'nepali song hits' },
  { key: 'bollywood', label: 'Bollywood', query: 'bollywood song hits' },
  { key: 'pop', label: 'Pop', query: 'pop song trending' },
  { key: 'romantic', label: 'Romantic', query: 'nepali romantic song' },
  { key: 'devotional', label: 'Devotional', query: 'nepali devotional song bhajan' },
] as const

type GenreKey = (typeof GENRE_TABS)[number]['key']

const EFFECTS = ['Original', 'Reverb', 'Lo-Fi', 'Bass Boost', 'Acoustic', 'Nightcore'] as const

const DEBOUNCE_MS = 400

/* ------------------------------------------------------------------ */
/*  Helper – truncate title                                            */
/* ------------------------------------------------------------------ */
function truncateTitle(title: string, max = 35): string {
  let t = title
    .replace(/\s*[-–]\s*YouTube\s*$/i, '')
    .replace(/\s*[\[(]\s*Official\s*(Music\s*)?Video\s*[\])]\s*/gi, '')
    .replace(/\s*[\[(]\s*Lyric\s*Video\s*[\])]\s*/gi, '')
    .replace(/\s*[\[(]\s*Audio\s*[\])]\s*/gi, '')
    .replace(/\s*[\[(]\s*(Full\s*Song)\s*[\])]\s*/gi, '')
    .replace(/\s*[\[(]\s*(Slowed|Reverb|Remix|Cover)\s*[\])]\s*/gi, '')
    .trim()
  if (t.length > max) t = t.slice(0, max - 1) + '\u2026'
  return t || 'Unknown Song'
}

/* ================================================================== */
/*  MusicPicker Component                                              */
/* ================================================================== */
export function MusicPicker({ onSelect, onClose, selectedTrack }: MusicPickerProps) {
  /* ---- state ---- */
  const [activeTab, setActiveTab] = useState<GenreKey>('foryou')
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [songs, setSongs] = useState<MusicTrack[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [internalSelected, setInternalSelected] = useState<MusicTrack | null>(selectedTrack ?? null)
  const [selectedEffect, setSelectedEffect] = useState<string>('Original')
  const [startTime, setStartTime] = useState<number>(0)

  const [previewingId, setPreviewingId] = useState<string | null>(null)

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const tabContentRef = useRef<HTMLDivElement>(null)

  /* ---- fetch songs ---- */
  const fetchSongs = useCallback(async (query: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/music?q=${encodeURIComponent(query)}`)
      const data = await res.json()
      if (res.ok && data.songs?.length > 0) {
        setSongs(data.songs)
      } else {
        setSongs([])
        setError('No songs found. Try a different search.')
      }
    } catch {
      setSongs([])
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  /* ---- load genre on tab change ---- */
  useEffect(() => {
    if (isSearching) return // don't override search results
    const tab = GENRE_TABS.find(t => t.key === activeTab)
    if (tab) fetchSongs(tab.query)
  }, [activeTab, isSearching, fetchSongs])

  /* ---- debounced search ---- */
  useEffect(() => {
    if (!searchQuery.trim()) {
      setIsSearching(false)
      return
    }

    setIsSearching(true)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)

    searchTimerRef.current = setTimeout(() => {
      fetchSongs(searchQuery)
    }, DEBOUNCE_MS)

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    }
  }, [searchQuery, fetchSongs])

  /* ---- cleanup preview on unmount ---- */
  useEffect(() => {
    return () => setPreviewingId(null)
  }, [])

  /* ---- handlers ---- */
  const handleSongClick = (song: MusicTrack) => {
    if (internalSelected?.id === song.id) {
      // Deselect
      setInternalSelected(null)
      setPreviewingId(null)
    } else {
      setInternalSelected(song)
    }
  }

  const handlePlayPreview = (song: MusicTrack, e: React.MouseEvent) => {
    e.stopPropagation()
    if (previewingId === song.id) {
      setPreviewingId(null)
    } else {
      setPreviewingId(song.id)
    }
  }

  const handleDone = () => {
    if (!internalSelected) return
    onSelect({
      ...internalSelected,
      effect: selectedEffect !== 'Original' ? selectedEffect : undefined,
      startTime: startTime > 0 ? startTime : undefined,
    })
  }

  const handleCloseSearch = () => {
    setSearchQuery('')
    setIsSearching(false)
  }

  /* ================================================================ */
  /*  RENDER                                                           */
  /* ================================================================ */
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 40 }}
      transition={{ type: 'spring', damping: 28, stiffness: 300 }}
      className="fixed inset-0 z-50 bg-white flex flex-col"
    >
      {/* ---- Header ---- */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100 flex-shrink-0">
        <button
          onClick={onClose}
          className="p-1 hover:bg-neutral-100 rounded-full transition-colors"
          aria-label="Close music picker"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <h2 className="font-semibold text-sm">Add Music</h2>
        <div className="w-7" />
      </div>

      {/* ---- Search Bar ---- */}
      <div className="px-4 py-3 flex-shrink-0">
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search songs, artists..."
            className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-neutral-100 text-sm outline-none focus:ring-2 focus:ring-black/20 placeholder:text-neutral-400 transition-all"
            autoFocus={false}
          />
          {searchQuery && (
            <button
              onClick={handleCloseSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full bg-neutral-300 hover:bg-neutral-400 transition-colors"
              aria-label="Clear search"
            >
              <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* ---- Genre Tabs ---- */}
      {!isSearching && (
        <div className="flex-shrink-0 border-b border-neutral-100">
          <div className="flex overflow-x-auto px-4 gap-1 scrollbar-none">
            {GENRE_TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className="relative flex-shrink-0 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap"
              >
                <span className={activeTab === tab.key ? 'text-black' : 'text-neutral-400 hover:text-neutral-600'}>
                  {tab.label}
                </span>
                {activeTab === tab.key && (
                  <motion.div
                    layoutId="genreTabIndicator"
                    className="absolute bottom-0 left-3 right-3 h-[2px] bg-black rounded-full"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ---- Song List ---- */}
      <div ref={tabContentRef} className="flex-1 overflow-y-auto min-h-0">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <div className="w-6 h-6 border-2 border-neutral-200 border-t-black rounded-full animate-spin mb-3" />
            <p className="text-xs text-neutral-400">Finding music...</p>
          </div>
        ) : error && songs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-6">
            <svg className="w-10 h-10 text-neutral-200 mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <p className="text-xs text-neutral-400 text-center">{error}</p>
            <button
              onClick={() => {
                if (isSearching) fetchSongs(searchQuery)
                else {
                  const tab = GENRE_TABS.find(t => t.key === activeTab)
                  if (tab) fetchSongs(tab.query)
                }
              }}
              className="text-xs text-black font-medium mt-2 hover:underline"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="divide-y divide-neutral-50">
            {songs.map((song) => {
              const isSelected = internalSelected?.id === song.id
              const isPreviewing = previewingId === song.id

              return (
                <motion.button
                  key={song.id}
                  onClick={() => handleSongClick(song)}
                  className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left ${
                    isSelected ? 'bg-black/5' : 'hover:bg-neutral-50'
                  }`}
                  whileTap={{ scale: 0.99 }}
                >
                  {/* Album art thumbnail */}
                  <div className="relative flex-shrink-0">
                    <img
                      src={song.thumbnail}
                      alt=""
                      className={`w-12 h-12 rounded-lg object-cover transition-all ${
                        isSelected ? 'ring-2 ring-black' : ''
                      }`}
                    />
                    {/* Play preview button overlay */}
                    <div
                      onClick={(e) => handlePlayPreview(song, e)}
                      className={`absolute inset-0 flex items-center justify-center rounded-lg transition-all cursor-pointer ${
                        isPreviewing ? 'bg-black/60' : 'bg-black/0 hover:bg-black/30'
                      }`}
                    >
                      {isPreviewing ? (
                        <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                          <rect x="6" y="4" width="4" height="16" rx="1" />
                          <rect x="14" y="4" width="4" height="16" rx="1" />
                        </svg>
                      ) : (
                        <svg
                          className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 drop-shadow-md"
                          style={{ opacity: 0.8 }}
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                      )}
                    </div>
                  </div>

                  {/* Song info */}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium truncate ${isSelected ? 'text-black' : ''}`}>
                      {truncateTitle(song.title)}
                    </p>
                    <p className="text-xs text-neutral-400 truncate">{song.channel}</p>
                  </div>

                  {/* Duration badge */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isPreviewing && (
                      <div className="flex gap-[2px] items-end h-4">
                        {[1, 2, 3, 4].map((i) => (
                          <motion.div
                            key={i}
                            animate={{ height: [3, 6 + Math.random() * 8, 3] }}
                            transition={{
                              duration: 0.35 + Math.random() * 0.2,
                              repeat: Infinity,
                              repeatType: 'reverse',
                            }}
                            className="w-[2px] bg-black rounded-full"
                          />
                        ))}
                      </div>
                    )}

                    {/* Selected checkmark */}
                    {isSelected && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                      >
                        <svg className="w-5 h-5 text-black" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                        </svg>
                      </motion.div>
                    )}
                  </div>
                </motion.button>
              )
            })}
          </div>
        )}
      </div>

      {/* ---- Hidden YouTube preview iframe ---- */}
      <AnimatePresence>
        {previewingId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed w-0 h-0 overflow-hidden pointer-events-none"
            aria-hidden="true"
          >
            <iframe
              key={previewingId}
              src={`https://www.youtube.com/embed/${previewingId}?autoplay=1&start=${startTime}&end=${startTime + 15}&enablejsapi=0`}
              allow="autoplay"
              title="Music preview"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- Bottom Panel: Selected song + Effects + Start time + Done ---- */}
      <AnimatePresence>
        {internalSelected && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="flex-shrink-0 border-t border-neutral-100 bg-white"
          >
            {/* Effects row */}
            <div className="px-4 pt-3 pb-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 mb-2">Effects</p>
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                {EFFECTS.map((effect) => (
                  <button
                    key={effect}
                    onClick={() => setSelectedEffect(effect)}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                      selectedEffect === effect
                        ? 'bg-black text-white'
                        : 'bg-transparent border border-neutral-200 text-neutral-500 hover:border-neutral-400'
                    }`}
                  >
                    {effect}
                  </button>
                ))}
              </div>
            </div>

            {/* Start time slider */}
            <div className="px-4 pb-2">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">Start Time</p>
                <span className="text-[10px] font-medium text-neutral-500">{startTime}s</span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={startTime}
                onChange={(e) => setStartTime(Number(e.target.value))}
                className="w-full h-1 bg-neutral-200 rounded-full appearance-none cursor-pointer accent-black"
              />
            </div>

            {/* Selected song info + Done button */}
            <div className="flex items-center gap-3 px-4 py-3 bg-neutral-50">
              <img
                src={internalSelected.thumbnail}
                alt=""
                className="w-11 h-11 rounded-lg object-cover flex-shrink-0 ring-1 ring-neutral-200"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{truncateTitle(internalSelected.title)}</p>
                <div className="flex items-center gap-1.5">
                  <p className="text-xs text-neutral-400 truncate">{internalSelected.channel}</p>
                  {selectedEffect !== 'Original' && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-black/10 rounded-full text-neutral-600 font-medium flex-shrink-0">
                      {selectedEffect}
                    </span>
                  )}
                  {startTime > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-black/10 rounded-full text-neutral-600 font-medium flex-shrink-0">
                      @ {startTime}s
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={handleDone}
                className="flex-shrink-0 px-5 py-2 bg-black text-white text-sm font-semibold rounded-full hover:bg-neutral-800 active:scale-95 transition-all"
              >
                Done
              </button>
            </div>

            {/* Safe area padding */}
            <div className="h-[env(safe-area-inset-bottom,0px)]" />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
