'use client'

import React, { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { BackIcon } from './nexus-icons'

export function UploadScreen() {
  const { user } = useAuthStore()
  const { navigateTo } = useAppStore()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [caption, setCaption] = useState('')
  const [postType, setPostType] = useState<'image' | 'video' | 'text'>('text')
  const [uploading, setUploading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (!selectedFile) return

    setFile(selectedFile)
    if (selectedFile.type.startsWith('image/')) {
      setPostType('image')
    } else if (selectedFile.type.startsWith('video/')) {
      setPostType('video')
    }

    const reader = new FileReader()
    reader.onloadend = () => setPreview(reader.result as string)
    reader.readAsDataURL(selectedFile)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const droppedFile = e.dataTransfer.files[0]
    if (!droppedFile) return

    setFile(droppedFile)
    if (droppedFile.type.startsWith('image/')) {
      setPostType('image')
    } else if (droppedFile.type.startsWith('video/')) {
      setPostType('video')
    }

    const reader = new FileReader()
    reader.onloadend = () => setPreview(reader.result as string)
    reader.readAsDataURL(droppedFile)
  }

  const handleSubmit = async () => {
    if (!user) return
    setUploading(true)
    setError('')

    try {
      let mediaUrl: string | null = null

      if (file) {
        const formData = new FormData()
        formData.append('file', file)
        formData.append('userId', user.id)
        formData.append('bucket', postType === 'video' ? 'videos' : 'images')

        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        })
        const uploadData = await uploadRes.json()

        if (!uploadRes.ok) {
          setError(uploadData.error || 'Upload failed')
          return
        }
        mediaUrl = uploadData.url
      }

      const postRes = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          media_url: mediaUrl,
          caption: caption.trim() || null,
          type: file ? postType : 'text',
        }),
      })

      if (!postRes.ok) {
        const postData = await postRes.json()
        setError(postData.error || 'Failed to create post')
        return
      }

      setSuccess(true)
      setTimeout(() => {
        setFile(null)
        setPreview(null)
        setCaption('')
        setPostType('text')
        setSuccess(false)
        navigateTo('home')
      }, 1500)
    } catch (err) {
      setError('Something went wrong. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const suggestedHashtags = ['#nepal', '#nexus', '#photography', '#travel', '#nature', '#vlog', '#music', '#art']

  return (
    <div className="min-h-[calc(100vh-8rem)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100">
        <button onClick={() => navigateTo('home')} className="p-1 hover:bg-neutral-100 rounded-full transition-colors">
          <BackIcon className="w-5 h-5" />
        </button>
        <h2 className="font-semibold text-sm">New Post</h2>
        <div className="w-7" />
      </div>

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
              <svg className="w-10 h-10 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </motion.div>
            <h3 className="text-lg font-semibold">Post shared!</h3>
            <p className="text-sm text-neutral-400 mt-1">Your post is now live</p>
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 p-4 space-y-4"
          >
            {/* Media Preview / Upload Area */}
            {preview ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative rounded-2xl overflow-hidden bg-neutral-100"
              >
                {postType === 'video' ? (
                  <video src={preview} controls playsInline className="w-full max-h-[300px] object-contain" />
                ) : (
                  <img src={preview} alt="Preview" className="w-full max-h-[300px] object-contain" />
                )}
                <button
                  onClick={() => { setFile(null); setPreview(null); setPostType('text') }}
                  className="absolute top-3 right-3 w-8 h-8 bg-black/50 backdrop-blur-sm rounded-full flex items-center justify-center"
                >
                  <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </motion.div>
            ) : (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-neutral-200 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer hover:border-neutral-400 hover:bg-neutral-50 transition-all min-h-[200px]"
              >
                <svg className="w-12 h-12 text-neutral-300 mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
                  <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                </svg>
                <p className="text-sm font-medium text-neutral-600">Tap to upload</p>
                <p className="text-xs text-neutral-400 mt-1">Photos and videos</p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              onChange={handleFileSelect}
              className="hidden"
            />

            {/* Post Type Tabs */}
            <div className="flex gap-2">
              {(['image', 'video', 'text'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setPostType(type)}
                  className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                    postType === type
                      ? 'bg-black text-white'
                      : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                  }`}
                >
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </button>
              ))}
            </div>

            {/* Caption */}
            <div>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write a caption..."
                rows={3}
                className="w-full px-4 py-3 rounded-xl border border-neutral-200 focus:border-black focus:ring-1 focus:ring-black outline-none transition-all text-sm resize-none bg-neutral-50 focus:bg-white"
              />
              <div className="flex gap-1.5 mt-2 flex-wrap">
                {suggestedHashtags.map(tag => (
                  <button
                    key={tag}
                    onClick={() => setCaption(prev => prev + (prev && !prev.endsWith(' ') ? ' ' : '') + tag + ' ')}
                    className="px-2.5 py-1 bg-neutral-100 rounded-full text-xs text-neutral-600 hover:bg-neutral-200 transition-colors"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Error */}
            {error && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-500 text-xs text-center">
                {error}
              </motion.p>
            )}

            {/* Submit */}
            <button
              onClick={handleSubmit}
              disabled={uploading || (!file && !caption.trim())}
              className="w-full py-3.5 bg-black text-white rounded-xl font-medium text-sm hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
            >
              {uploading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Uploading...
                </span>
              ) : 'Share'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
