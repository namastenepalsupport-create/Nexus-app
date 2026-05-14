'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { BackIcon } from './nexus-icons'

interface MusicTrack {
  id: string
  title: string
  channel: string
  thumbnail: string
}

type UploadMode = 'post' | 'story'
type PostType = 'image' | 'video' | 'text'

const IMAGE_MAX_SIZE = 50 * 1024 * 1024   // 50 MB
const VIDEO_MAX_SIZE = 100 * 1024 * 1024  // 100 MB
const STORY_CAPTION_LIMIT = 100

const SUGGESTED_HASHTAGS = [
  '#nepal', '#nexus', '#photography', '#travel',
  '#nature', '#vlog', '#music', '#art',
]

/* ------------------------------------------------------------------ */
/*  uploadWithProgress – wraps XMLHttpRequest to expose upload %       */
/* ------------------------------------------------------------------ */
function uploadWithProgress(
  url: string,
  formData: FormData,
  onProgress: (percent: number) => void,
): Promise<{ ok: boolean; status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const pct = Math.round((e.loaded / e.total) * 100)
        onProgress(pct)
      }
    })

    xhr.addEventListener('load', () => {
      let data: any
      try { data = JSON.parse(xhr.responseText) } catch { data = {} }
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, data })
    })

    xhr.addEventListener('error', () => reject(new Error('Network error')))
    xhr.addEventListener('abort', () => reject(new Error('Upload aborted')))

    xhr.open('POST', url)
    xhr.send(formData)
  })
}

/* ------------------------------------------------------------------ */
/*  Helper – format bytes                                             */
/* ------------------------------------------------------------------ */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/* ------------------------------------------------------------------ */
/*  Helper – format seconds → mm:ss                                   */
/* ------------------------------------------------------------------ */
function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

/* ================================================================== */
/*  UploadScreen                                                       */
/* ================================================================== */
export function UploadScreen() {
  const { user } = useAuthStore()
  const { navigateTo } = useAppStore()

  /* ---- state ---- */
  const [mode, setMode] = useState<UploadMode>('post')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [postType, setPostType] = useState<PostType>('text')
  const [caption, setCaption] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [videoDuration, setVideoDuration] = useState<number | null>(null)
  const [videoPlaying, setVideoPlaying] = useState(false)
  const [selectedMusic, setSelectedMusic] = useState<MusicTrack | null>(null)
  const [showMusicPicker, setShowMusicPicker] = useState(false)
  const [musicSearch, setMusicSearch] = useState('')
  const [musicResults, setMusicResults] = useState<MusicTrack[]>([])
  const [searching, setSearching] = useState(false)
  const [trendingMusic, setTrendingMusic] = useState<MusicTrack[]>([])
  const [musicError, setMusicError] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  /* ---- load trending music on mount ---- */
  useEffect(() => {
    fetchTrendingMusic()
  }, [])

  const fetchTrendingMusic = async () => {
    try {
      const res = await fetch('/api/music?q=nepali+song+trending')
      const data = await res.json()
      if (res.ok) setTrendingMusic(data.songs || [])
    } catch {}
  }

  const searchMusic = async (query: string) => {
    if (!query.trim()) {
      setMusicResults([])
      setMusicError('')
      return
    }
    // Debounce: cancel previous timer, set new one
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(async () => {
      setSearching(true)
      setMusicError('')
      try {
        const res = await fetch(`/api/music?q=${encodeURIComponent(query)}`)
        const data = await res.json()
        if (res.ok) {
          setMusicResults(data.songs || [])
          if (!data.songs || data.songs.length === 0) {
            setMusicError('No songs found. Try a different search.')
          }
        } else {
          setMusicError('Search failed. Please try again.')
          setMusicResults([])
        }
      } catch {
        setMusicError('Network error. Please try again.')
        setMusicResults([])
      } finally {
        setSearching(false)
      }
    }, 400) // 400ms debounce
  }

  /* ---- dismiss error after 5s ---- */
  const showError = useCallback((msg: string) => {
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current)
    setError(msg)
    errorTimerRef.current = setTimeout(() => setError(''), 5000)
  }, [])

  /* ---- clear all media state ---- */
  const clearMedia = useCallback(() => {
    setFile(null)
    setPreview(null)
    setPostType('text')
    setVideoDuration(null)
    setVideoPlaying(false)
  }, [])

  /* ---- validate & set file ---- */
  const processFile = useCallback((selected: File) => {
    const isImage = selected.type.startsWith('image/')
    const isVideo = selected.type.startsWith('video/')

    if (!isImage && !isVideo) {
      showError('Unsupported file type. Please select an image or video.')
      return
    }

    if (isImage && selected.size > IMAGE_MAX_SIZE) {
      showError(`Image too large (${formatBytes(selected.size)}). Max 50 MB.`)
      return
    }

    if (isVideo && selected.size > VIDEO_MAX_SIZE) {
      showError(`Video too large (${formatBytes(selected.size)}). Max 100 MB.`)
      return
    }

    setFile(selected)
    setPostType(isVideo ? 'video' : 'image')
    setVideoDuration(null)
    setVideoPlaying(false)

    const reader = new FileReader()
    reader.onloadend = () => setPreview(reader.result as string)
    reader.readAsDataURL(selected)
  }, [showError])

  /* ---- input change ---- */
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected) processFile(selected)
  }, [processFile])

  /* ---- drag & drop ---- */
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const dropped = e.dataTransfer.files[0]
    if (dropped) processFile(dropped)
  }, [processFile])

  /* ---- video metadata ---- */
  const handleVideoLoaded = useCallback(() => {
    if (videoRef.current && isFinite(videoRef.current.duration)) {
      setVideoDuration(videoRef.current.duration)
    }
  }, [])

  const toggleVideoPlay = useCallback(() => {
    if (!videoRef.current) return
    if (videoRef.current.paused) {
      videoRef.current.play()
      setVideoPlaying(true)
    } else {
      videoRef.current.pause()
      setVideoPlaying(false)
    }
  }, [])

  /* ---- submit ---- */
  const handleSubmit = useCallback(async () => {
    if (!user) return
    setUploading(true)
    setUploadProgress(0)
    setError('')

    try {
      let mediaUrl: string | null = null

      /* upload media if present */
      if (file) {
        const formData = new FormData()
        formData.append('file', file)
        formData.append('userId', user.id)
        formData.append('bucket', postType === 'video' ? 'videos' : 'images')

        const uploadRes = await uploadWithProgress('/api/upload', formData, (pct) => {
          setUploadProgress(pct)
        })

        if (!uploadRes.ok) {
          showError(uploadRes.data?.error || 'Upload failed')
          return
        }
        mediaUrl = uploadRes.data.url
      }

      /* create post or story */
      const endpoint = mode === 'story' ? '/api/stories' : '/api/posts'

      const body: Record<string, any> = {
        user_id: user.id,
        media_url: mediaUrl,
        caption: caption.trim() || null,
        type: file ? postType : 'text',
      }

      if (mode === 'story') {
        body.media_type = postType === 'video' ? 'video' : 'image'
        if (videoDuration) body.duration = Math.ceil(videoDuration)
        body.music_title = selectedMusic?.title || null
        body.music_artist = selectedMusic?.channel || null
        body.music_url = selectedMusic ? `https://www.youtube.com/watch?v=${selectedMusic.id}` : null
        body.music_thumbnail = selectedMusic?.thumbnail || null
        // Cap story duration at 30 seconds (like Instagram/WhatsApp)
        if (body.duration) body.duration = Math.min(body.duration, 30)
      } else {
        // Post mode - include music fields
        if (selectedMusic) {
          body.music_video_id = selectedMusic.id
          body.music_title = selectedMusic.title
          body.music_artist = selectedMusic.channel
        }
      }

      const createRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!createRes.ok) {
        const data = await createRes.json()
        showError(data.error || `Failed to create ${mode}`)
        return
      }

      /* success */
      setSuccess(true)
      setTimeout(() => {
        clearMedia()
        setCaption('')
        setUploadProgress(0)
        setSelectedMusic(null)
        setSuccess(false)
        navigateTo('home')
      }, 1500)
    } catch (err: any) {
      showError(err?.message || 'Something went wrong. Please try again.')
    } finally {
      setUploading(false)
    }
  }, [user, file, postType, caption, mode, videoDuration, selectedMusic, showError, clearMedia, navigateTo])

  /* ---- derived ---- */
  const canSubmit =
    !uploading &&
    ((mode === 'post' && (file || caption.trim())) || (mode === 'story' && file))

  /* ================================================================ */
  /*  RENDER                                                           */
  /* ================================================================ */
  return (
    <div className="min-h-[calc(100vh-8rem)] flex flex-col bg-white">
      {/* ---- Header ---- */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100">
        <button
          onClick={() => navigateTo('home')}
          className="p-1 hover:bg-neutral-100 rounded-full transition-colors"
          aria-label="Go back"
        >
          <BackIcon className="w-5 h-5" />
        </button>
        <h2 className="font-semibold text-sm">
          {mode === 'post' ? 'New Post' : 'New Story'}
        </h2>
        <div className="w-7" />
      </div>

      {/* ---- Mode Tabs ---- */}
      <div className="px-4 pt-3 pb-1">
        <div className="flex bg-neutral-100 rounded-xl p-1">
          {(['post', 'story'] as const).map((m) => (
            <button
              key={m}
              onClick={() => { if (!uploading) setMode(m) }}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
                mode === m
                  ? 'bg-white text-black shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-600'
              }`}
            >
              {m === 'post' ? 'Post' : 'Story'}
            </button>
          ))}
        </div>
      </div>

      {/* ---- Body ---- */}
      <AnimatePresence mode="wait">
        {success ? (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex-1 flex flex-col items-center justify-center p-6"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', delay: 0.1 }}
              className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center mb-4"
            >
              <svg
                className="w-10 h-10 text-green-500"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </motion.div>
            <h3 className="text-lg font-semibold">
              {mode === 'post' ? 'Post shared!' : 'Story shared!'}
            </h3>
            <p className="text-sm text-neutral-400 mt-1">
              {mode === 'post' ? 'Your post is now live' : 'Your story is now live'}
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 p-4 space-y-4"
          >
            {/* ---- Media Preview / Upload Area ---- */}
            {preview ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative rounded-2xl overflow-hidden bg-neutral-100"
              >
                {postType === 'video' ? (
                  <div className="relative">
                    <video
                      ref={videoRef}
                      src={preview}
                      playsInline
                      loop
                      preload="metadata"
                      onLoadedMetadata={handleVideoLoaded}
                      onClick={toggleVideoPlay}
                      className="w-full max-h-[300px] object-contain cursor-pointer"
                    />

                    {/* Play / Pause overlay */}
                    <AnimatePresence>
                      {!videoPlaying && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          onClick={toggleVideoPlay}
                          className="absolute inset-0 flex items-center justify-center bg-black/20 cursor-pointer"
                        >
                          <div className="w-14 h-14 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-lg">
                            <svg
                              className="w-6 h-6 text-black ml-0.5"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <polygon points="5 3 19 12 5 21 5 3" />
                            </svg>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Video info badge */}
                    <div className="absolute bottom-3 left-3 flex gap-2">
                      {videoDuration !== null && (
                        <span className="px-2.5 py-1 bg-black/60 backdrop-blur-sm rounded-lg text-[11px] text-white font-medium">
                          {formatDuration(videoDuration)}
                        </span>
                      )}
                      {file && (
                        <span className="px-2.5 py-1 bg-black/60 backdrop-blur-sm rounded-lg text-[11px] text-white font-medium">
                          {formatBytes(file.size)}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <img
                    src={preview}
                    alt="Preview"
                    className="w-full max-h-[300px] object-contain"
                  />
                )}

                {/* Remove button */}
                <button
                  onClick={clearMedia}
                  className="absolute top-3 right-3 w-8 h-8 bg-black/50 backdrop-blur-sm rounded-full flex items-center justify-center hover:bg-black/70 transition-colors"
                  aria-label="Remove media"
                >
                  <svg
                    className="w-4 h-4 text-white"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>

                {/* Image size badge */}
                {postType === 'image' && file && (
                  <div className="absolute bottom-3 left-3">
                    <span className="px-2.5 py-1 bg-black/60 backdrop-blur-sm rounded-lg text-[11px] text-white font-medium">
                      {formatBytes(file.size)}
                    </span>
                  </div>
                )}
              </motion.div>
            ) : (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-neutral-200 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer hover:border-neutral-400 hover:bg-neutral-50 transition-all min-h-[220px]"
              >
                <svg
                  className="w-12 h-12 text-neutral-300 mb-3"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1}
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <p className="text-sm font-medium text-neutral-600">
                  Tap to upload or drag &amp; drop
                </p>
                <p className="text-xs text-neutral-400 mt-1">
                  Images &amp; Videos
                </p>
                <div className="flex gap-3 mt-3">
                  <span className="text-[11px] text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-full">
                    Images up to 50 MB
                  </span>
                  <span className="text-[11px] text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-full">
                    Videos up to 100 MB
                  </span>
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              onChange={handleFileSelect}
              className="hidden"
            />

            {/* ---- Upload Progress ---- */}
            <AnimatePresence>
              {uploading && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-neutral-500">
                        {uploadProgress < 100 ? 'Uploading...' : 'Processing...'}
                      </span>
                      <span className="text-xs font-semibold text-black">
                        {uploadProgress}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-black rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${uploadProgress}%` }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ---- Mode-specific content ---- */}
            {mode === 'post' ? (
              /* ---- Post Mode ---- */
              <>
                {/* Caption */}
                <div>
                  <textarea
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Write a caption..."
                    rows={3}
                    disabled={uploading}
                    className="w-full px-4 py-3 rounded-xl border border-neutral-200 focus:border-black focus:ring-1 focus:ring-black outline-none transition-all text-sm resize-none bg-neutral-50 focus:bg-white disabled:opacity-50"
                  />
                  <div className="flex gap-1.5 mt-2 flex-wrap">
                    {SUGGESTED_HASHTAGS.map((tag) => (
                      <button
                        key={tag}
                        onClick={() =>
                          setCaption((prev) =>
                            prev + (prev && !prev.endsWith(' ') ? ' ' : '') + tag + ' '
                          )
                        }
                        disabled={uploading}
                        className="px-2.5 py-1 bg-neutral-100 rounded-full text-xs text-neutral-600 hover:bg-neutral-200 transition-colors disabled:opacity-40"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Music Picker */}
                <div>
                  <button
                    onClick={() => setShowMusicPicker(!showMusicPicker)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl border border-neutral-200 hover:bg-neutral-50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-lg bg-neutral-100 flex items-center justify-center">
                      <svg className="w-5 h-5 text-neutral-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                      </svg>
                    </div>
                    <div className="flex-1 text-left">
                      {selectedMusic ? (
                        <>
                          <p className="text-sm font-medium truncate max-w-[180px]">{selectedMusic.title}</p>
                          <p className="text-xs text-neutral-400 truncate max-w-[180px]">{selectedMusic.channel}</p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-medium">Add music</p>
                          <p className="text-xs text-neutral-400">Trending Nepali songs</p>
                        </>
                      )}
                    </div>
                    {selectedMusic && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); setSelectedMusic(null) }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setSelectedMusic(null) } }}
                        className="p-1 hover:bg-neutral-100 rounded-full cursor-pointer"
                      >
                        <svg className="w-4 h-4 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                      </div>
                    )}
                    <svg className={`w-4 h-4 text-neutral-400 transition-transform ${showMusicPicker ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <polyline points="6 9 12 15 18 9"/>
                    </svg>
                  </button>

                  {/* Music Picker Dropdown */}
                  <AnimatePresence>
                    {showMusicPicker && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 border border-neutral-200 rounded-xl overflow-hidden">
                          <div className="p-3 border-b border-neutral-100">
                            <div className="relative">
                              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3" />
                              </svg>
                              <input
                                type="text"
                                value={musicSearch}
                                onChange={(e) => { setMusicSearch(e.target.value); searchMusic(e.target.value) }}
                                placeholder="Search Nepali songs..."
                                className="w-full pl-9 pr-4 py-2 rounded-lg bg-neutral-50 text-sm outline-none focus:ring-1 focus:ring-black placeholder:text-neutral-400"
                              />
                            </div>
                          </div>
                          <div className="max-h-60 overflow-y-auto">
                            {searching ? (
                              <div className="flex items-center justify-center py-6">
                                <div className="w-5 h-5 border-2 border-neutral-200 border-t-black rounded-full animate-spin" />
                              </div>
                            ) : musicError ? (
                              <div className="py-6 text-center">
                                <p className="text-xs text-neutral-400">{musicError}</p>
                                <button
                                  onClick={() => searchMusic(musicSearch)}
                                  className="text-xs text-black font-medium mt-1 hover:underline"
                                >
                                  Retry
                                </button>
                              </div>
                            ) : (musicSearch ? musicResults : trendingMusic).length === 0 ? (
                              <div className="py-6 text-center">
                                <p className="text-xs text-neutral-400">{musicSearch ? 'No songs found. Try different keywords.' : 'Loading trending music...'}</p>
                              </div>
                            ) : (
                              (musicSearch ? musicResults : trendingMusic).map(song => (
                                <button
                                  key={song.id}
                                  onClick={() => { setSelectedMusic(song); setShowMusicPicker(false) }}
                                  className={`w-full flex items-center gap-3 p-3 hover:bg-neutral-50 transition-colors text-left ${
                                    selectedMusic?.id === song.id ? 'bg-neutral-50' : ''
                                  }`}
                                >
                                  <img src={song.thumbnail} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium truncate">{song.title}</p>
                                    <p className="text-xs text-neutral-400 truncate">{song.channel}</p>
                                  </div>
                                  {selectedMusic?.id === song.id && (
                                    <svg className="w-4 h-4 text-black flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                      <polyline points="20 6 9 17 4 12"/>
                                    </svg>
                                  )}
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </>
            ) : (
              /* ---- Story Mode ---- */
              <div>
                <textarea
                  value={caption}
                  onChange={(e) => {
                    if (e.target.value.length <= STORY_CAPTION_LIMIT) {
                      setCaption(e.target.value)
                    }
                  }}
                  placeholder="Add a caption (optional)..."
                  rows={2}
                  disabled={uploading}
                  maxLength={STORY_CAPTION_LIMIT}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 focus:border-black focus:ring-1 focus:ring-black outline-none transition-all text-sm resize-none bg-neutral-50 focus:bg-white disabled:opacity-50"
                />
                <div className="flex justify-end mt-1">
                  <span className="text-[11px] text-neutral-400">
                    {caption.length}/{STORY_CAPTION_LIMIT}
                  </span>
                </div>

                {/* Story Music Picker */}
                <div className="mt-3">
                  <button
                    onClick={() => setShowMusicPicker(!showMusicPicker)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl border border-neutral-200 hover:bg-neutral-50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-lg bg-neutral-100 flex items-center justify-center">
                      <svg className="w-5 h-5 text-neutral-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                      </svg>
                    </div>
                    <div className="flex-1 text-left">
                      {selectedMusic ? (
                        <>
                          <p className="text-sm font-medium truncate max-w-[180px]">{selectedMusic.title}</p>
                          <p className="text-xs text-neutral-400 truncate max-w-[180px]">{selectedMusic.channel}</p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-medium">Add music</p>
                          <p className="text-xs text-neutral-400">Trending Nepali songs</p>
                        </>
                      )}
                    </div>
                    {selectedMusic && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); setSelectedMusic(null) }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setSelectedMusic(null) } }}
                        className="p-1 hover:bg-neutral-100 rounded-full cursor-pointer"
                      >
                        <svg className="w-4 h-4 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                      </div>
                    )}
                    <svg className={`w-4 h-4 text-neutral-400 transition-transform ${showMusicPicker ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <polyline points="6 9 12 15 18 9"/>
                    </svg>
                  </button>

                  {/* Music Picker Dropdown */}
                  <AnimatePresence>
                    {showMusicPicker && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 border border-neutral-200 rounded-xl overflow-hidden">
                          <div className="p-3 border-b border-neutral-100">
                            <div className="relative">
                              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3" />
                              </svg>
                              <input
                                type="text"
                                value={musicSearch}
                                onChange={(e) => { setMusicSearch(e.target.value); searchMusic(e.target.value) }}
                                placeholder="Search Nepali songs..."
                                className="w-full pl-9 pr-4 py-2 rounded-lg bg-neutral-50 text-sm outline-none focus:ring-1 focus:ring-black placeholder:text-neutral-400"
                              />
                            </div>
                          </div>
                          <div className="max-h-60 overflow-y-auto">
                            {searching ? (
                              <div className="flex items-center justify-center py-6">
                                <div className="w-5 h-5 border-2 border-neutral-200 border-t-black rounded-full animate-spin" />
                              </div>
                            ) : musicError ? (
                              <div className="py-6 text-center">
                                <p className="text-xs text-neutral-400">{musicError}</p>
                                <button
                                  onClick={() => searchMusic(musicSearch)}
                                  className="text-xs text-black font-medium mt-1 hover:underline"
                                >
                                  Retry
                                </button>
                              </div>
                            ) : (musicSearch ? musicResults : trendingMusic).length === 0 ? (
                              <div className="py-6 text-center">
                                <p className="text-xs text-neutral-400">{musicSearch ? 'No songs found. Try different keywords.' : 'Loading trending music...'}</p>
                              </div>
                            ) : (
                              (musicSearch ? musicResults : trendingMusic).map(song => (
                                <button
                                  key={song.id}
                                  onClick={() => { setSelectedMusic(song); setShowMusicPicker(false) }}
                                  className={`w-full flex items-center gap-3 p-3 hover:bg-neutral-50 transition-colors text-left ${
                                    selectedMusic?.id === song.id ? 'bg-neutral-50' : ''
                                  }`}
                                >
                                  <img src={song.thumbnail} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium truncate">{song.title}</p>
                                    <p className="text-xs text-neutral-400 truncate">{song.channel}</p>
                                  </div>
                                  {selectedMusic?.id === song.id && (
                                    <svg className="w-4 h-4 text-black flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                      <polyline points="20 6 9 17 4 12"/>
                                    </svg>
                                  )}
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* ---- Error ---- */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-100 rounded-xl"
                >
                  <svg
                    className="w-4 h-4 text-red-500 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span className="text-xs text-red-600 font-medium">{error}</span>
                  <button
                    onClick={() => setError('')}
                    className="ml-auto p-0.5 hover:bg-red-100 rounded-full transition-colors"
                    aria-label="Dismiss error"
                  >
                    <svg
                      className="w-3.5 h-3.5 text-red-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ---- Submit ---- */}
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="w-full py-3.5 bg-black text-white rounded-xl font-medium text-sm hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
            >
              {uploading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {uploadProgress < 100 ? `Uploading ${uploadProgress}%` : 'Processing...'}
                </span>
              ) : (
                mode === 'post' ? 'Share' : 'Share Story'
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
