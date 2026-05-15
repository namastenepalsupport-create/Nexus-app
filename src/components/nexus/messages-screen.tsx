'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { BackIcon, SearchIcon, SendIcon, MicIcon, PlayIcon, PauseIcon, CloseIcon } from './nexus-icons'
import { useCall } from '@/context/call-context'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

interface Conversation {
  conversation_id?: string
  user: { id: string; username: string; profile_image: string | null }
  lastMessage: { message: string; created_at: string; sender_id: string; seen: boolean; message_type?: string | null } | null
  unreadCount: number
}

interface ChatMessage {
  id: string
  sender_id: string
  receiver_id: string
  message: string
  seen: boolean
  created_at: string
  sender?: { id: string; username: string; profile_image: string | null }
  message_type?: 'text' | 'voice' | 'image' | 'call_audio' | 'call_video' | 'story_reply'
  media_url?: string | null
  duration?: number
}

function formatTime(date: string) {
  const d = new Date(date)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const days = Math.floor(diff / 86400000)
  if (days < 1) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (days === 1) return 'Yesterday'
  if (days < 7) return d.toLocaleDateString([], { weekday: 'short' })
  return d.toLocaleDateString()
}

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

// Reaction emojis constant
const MSG_REACTION_EMOJIS = ['❤️', '😂', '😮', '😢', '👏', '🔥', '👍', '👎']

// ─── Read Receipt Checkmark ──────────────────────────────────────
function ReadReceipt({ seen, isOwn }: { seen: boolean; isOwn: boolean }) {
  if (!isOwn) return null
  return (
    <span className={`text-[10px] ml-0.5 ${seen ? 'text-blue-400' : 'text-background/40'}`}>
      {seen ? '✓✓' : '✓'}
    </span>
  )
}

// ─── Voice Message Bubble ──────────────────────────────────────
function VoiceMessageBubble({
  mediaUrl,
  duration: initialDuration,
  isOwn,
}: {
  mediaUrl: string
  duration: number
  isOwn: boolean
}) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [hasPlayed, setHasPlayed] = useState(false)
  const [duration, setDuration] = useState(initialDuration)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const animFrameRef = useRef<number>(0)

  // Generate pseudo-random waveform bars based on the duration
  const barCount = 32
  const waveformBars = useRef<number[]>([])
  if (waveformBars.current.length === 0) {
    for (let i = 0; i < barCount; i++) {
      // Create a somewhat realistic waveform pattern
      const base = 0.3 + Math.random() * 0.5
      const envelope = Math.sin((i / barCount) * Math.PI) * 0.3 + 0.7
      waveformBars.current.push(base * envelope)
    }
  }

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current)
      }
    }
  }, [])

  const updateProgressRef = useRef<() => void>()

  updateProgressRef.current = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime)
      if (!audioRef.current.paused) {
        animFrameRef.current = requestAnimationFrame(() => updateProgressRef.current?.())
      }
    }
  }

  const handlePlayPause = () => {
    if (!audioRef.current) {
      audioRef.current = new Audio(mediaUrl)
      audioRef.current.onended = () => {
        setIsPlaying(false)
        setCurrentTime(0)
      }
      audioRef.current.onerror = () => {
        setIsPlaying(false)
      }
      // Get duration from audio metadata if we don't have it
      audioRef.current.onloadedmetadata = () => {
        if (audioRef.current && audioRef.current.duration && audioRef.current.duration !== Infinity) {
          setDuration(Math.floor(audioRef.current.duration))
        }
      }
    }

    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
      cancelAnimationFrame(animFrameRef.current)
    } else {
      audioRef.current.play().then(() => {
        setIsPlaying(true)
        setHasPlayed(true)
        animFrameRef.current = requestAnimationFrame(() => updateProgressRef.current?.())
      }).catch(() => {
        setIsPlaying(false)
      })
    }
  }

  const effectiveDuration = duration > 0 ? duration : 1
  const progress = currentTime / effectiveDuration

  return (
    <div className="flex items-center gap-2.5 min-w-[180px]">
      <button
        onClick={handlePlayPause}
        className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
          isOwn ? 'bg-white/20 hover:bg-white/30' : 'bg-black/10 hover:bg-black/20'
        }`}
      >
        {isPlaying ? (
          <PauseIcon className={`w-3.5 h-3.5 ${isOwn ? 'text-white' : 'text-black'}`} />
        ) : (
          <PlayIcon className={`w-3.5 h-3.5 ${isOwn ? 'text-white' : 'text-black'}`} />
        )}
      </button>
      <div className="flex-1 flex items-center gap-0.5 h-7">
        {waveformBars.current.map((height, i) => {
          const barProgress = i / barCount
          const isActive = barProgress <= progress
          return (
            <motion.div
              key={i}
              className={`w-[3px] rounded-full transition-colors ${
                isActive
                  ? isOwn ? 'bg-white' : 'bg-black'
                  : isOwn ? 'bg-white/30' : 'bg-black/20'
              }`}
              style={{ height: `${height * 100}%` }}
              animate={isPlaying ? {
                height: [
                  `${height * 100}%`,
                  `${Math.max(0.15, height * (0.6 + Math.random() * 0.4)) * 100}%`,
                  `${height * 100}%`,
                ],
              } : {}}
              transition={isPlaying ? {
                duration: 0.4 + Math.random() * 0.3,
                repeat: Infinity,
                repeatType: 'reverse',
                ease: 'easeInOut',
                delay: i * 0.02,
              } : {}}
            />
          )
        })}
      </div>
      <span className={`text-[11px] font-medium flex-shrink-0 tabular-nums ${
        isOwn ? 'text-white/60' : 'text-neutral-400'
      }`}>
        {isPlaying ? formatDuration(currentTime) : formatDuration(effectiveDuration)}
      </span>
    </div>
  )
}

// ─── Call Log Bubble ────────────────────────────────────────────
function CallLogBubble({ msg, isOwn }: { msg: ChatMessage; isOwn: boolean }) {
  const isAudio = msg.message_type === 'call_audio'
  const isVideo = msg.message_type === 'call_video'
  const isMissed = msg.message?.toLowerCase().includes('missed') || msg.duration === 0
  const callLabel = isAudio ? 'Audio call' : isVideo ? 'Video call' : 'Call'
  const icon = isVideo ? '📹' : '📞'

  return (
    <motion.div
      key={msg.id}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      className="flex justify-center my-2"
    >
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/60">
        <span className="text-xs">{icon}</span>
        <span className={`text-xs ${isMissed ? 'text-red-500 font-medium' : 'text-muted-foreground'}`}>
          {isMissed
            ? `Missed ${callLabel.toLowerCase()}`
            : msg.duration && msg.duration > 0
              ? `${callLabel} - ${formatDuration(msg.duration)}`
              : callLabel
          }
        </span>
        <span className="text-[10px] text-muted-foreground/60 ml-1">
          {formatTime(msg.created_at)}
        </span>
      </div>
    </motion.div>
  )
}

// ─── Story Reply Bubble ─────────────────────────────────────────
function StoryReplyBubble({ msg, isOwn }: { msg: ChatMessage; isOwn: boolean }) {
  return (
    <div className="space-y-1">
      {/* Story reference header */}
      <div className={`flex items-center gap-2 px-3 py-2 rounded-xl ${
        isOwn
          ? 'bg-white/10 border border-white/10'
          : 'bg-gradient-to-r from-orange-500/10 via-pink-500/10 to-purple-500/10 border border-pink-500/10'
      }`}>
        {/* Gradient thumbnail placeholder */}
        <div className={`w-8 h-10 rounded-md flex-shrink-0 overflow-hidden ${
          isOwn
            ? 'bg-gradient-to-br from-purple-400 to-pink-400'
            : 'bg-gradient-to-br from-orange-400 to-pink-500'
        }`}>
          <div className="w-full h-full flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 text-white/80">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={1.5} />
              <path d="M10 8.5L16 12L10 15.5V8.5Z" fill="currentColor" />
            </svg>
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-[10px] font-medium ${isOwn ? 'text-white/60' : 'text-pink-600'}`}>
            Replied to your story
          </p>
        </div>
      </div>
      {/* Reply text */}
      {msg.message && msg.message !== 'Story reply' && (
        <p className={`text-sm break-words leading-relaxed ${
          isOwn ? 'text-background' : 'text-foreground'
        }`}>
          {msg.message}
        </p>
      )}
    </div>
  )
}

// ─── Recording Indicator ───────────────────────────────────────
function RecordingIndicator({
  elapsedTime,
  onCancel,
  onStop,
}: {
  elapsedTime: number
  onCancel: () => void
  onStop: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      className="flex items-center gap-3 w-full"
    >
      <motion.button
        whileTap={{ scale: 0.85 }}
        onClick={onCancel}
        className="p-2 rounded-full hover:bg-neutral-100 transition-colors"
      >
        <CloseIcon className="w-5 h-5 text-neutral-400" />
      </motion.button>
      <div className="flex items-center gap-2 flex-1">
        <motion.div
          animate={{ scale: [1, 1.3, 1], opacity: [1, 0.6, 1] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
          className="w-3 h-3 bg-red-500 rounded-full"
        />
        <span className="text-sm font-medium text-red-500">Recording</span>
        <span className="text-sm tabular-nums text-neutral-500">{formatDuration(elapsedTime)}</span>
      </div>
      <motion.button
        whileTap={{ scale: 0.85 }}
        onClick={onStop}
        className="p-2.5 bg-black rounded-full transition-opacity hover:opacity-90"
      >
        <div className="w-4 h-4 bg-white rounded-sm" />
      </motion.button>
    </motion.div>
  )
}

// ─── Main Messages Screen ─────────────────────────────────────
export function MessagesScreen() {
  const { user } = useAuthStore()
  const { navigateTo, selectedUserId } = useAppStore()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedChat, setSelectedChat] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sendingMessage, setSendingMessage] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<{ id: string; username: string; profile_image: string | null }[]>([])
  const [profileChatUser, setProfileChatUser] = useState<{ id: string; username: string; profile_image: string | null } | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // WebRTC calling - uses global call context
  const { startCall } = useCall()

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false)
  const [recordingElapsedTime, setRecordingElapsedTime] = useState(0)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const recordingStartTimeRef = useRef<number>(0)

  // Track which chats we've marked as read
  const markedReadRef = useRef<Set<string>>(new Set())

  // Long-press / context menu state
  const [contextMenuMsg, setContextMenuMsg] = useState<ChatMessage | null>(null)
  const [contextMenuPos, setContextMenuPos] = useState({ x: 0, y: 0 })
  const [showReactions, setShowReactions] = useState(false)
  const [activeReactionMsg, setActiveReactionMsg] = useState<string | null>(null)
  const [messageReactions, setMessageReactions] = useState<Record<string, { id: string; user_id: string; emoji: string; user?: { username: string; profile_image: string | null } }[]>>({})
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [confirmUnsend, setConfirmUnsend] = useState(false)
  const [confirmDeleteForMe, setConfirmDeleteForMe] = useState(false)

  // Auto-open chat when navigating from profile with selectedUserId
  useEffect(() => {
    if (selectedUserId && user && selectedUserId !== user.id) {
      setSelectedChat(selectedUserId)
      const fetchChatUser = async () => {
        try {
          const res = await fetch(`/api/users?userId=${selectedUserId}`)
          const data = await res.json()
          if (res.ok && data.profile) {
            const u = data.profile
            setProfileChatUser({ id: u.id, username: u.username, profile_image: u.profile_image })
            setConversations(prev => {
              if (prev.some(c => c.user.id === u.id)) return prev
              return [{
                user: { id: u.id, username: u.username, profile_image: u.profile_image },
                lastMessage: null,
                unreadCount: 0,
              }, ...prev]
            })
          }
        } catch (err) {
          console.error('Fetch chat user error:', err)
        }
      }
      fetchChatUser()
    }
  }, [selectedUserId, user])

  // Fetch conversations on mount
  useEffect(() => {
    if (user) fetchConversations()
  }, [user])

  // Fetch messages when selecting a chat
  useEffect(() => {
    if (selectedChat) {
      fetchMessages()
      markMessagesAsRead(selectedChat)
    }
  }, [selectedChat])

  // Polling for new messages
  useEffect(() => {
    if (!user || !selectedChat) return
    const interval = setInterval(() => {
      fetchMessages()
    }, 3000)
    return () => clearInterval(interval)
  }, [selectedChat, user])

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Focus input when chat opens
  useEffect(() => {
    if (selectedChat) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [selectedChat])

  // Cleanup recording on unmount
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current)
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop()
      }
    }
  }, [])

  // Click-outside handler to dismiss context menu
  useEffect(() => {
    if (!contextMenuMsg) return
    const handleClick = () => {
      if (!showReactions) setContextMenuMsg(null)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [contextMenuMsg, showReactions])

  // Fetch reactions for messages when chat opens
  useEffect(() => {
    if (messages.length === 0) return
    const fetchAllReactions = async () => {
      try {
        // Batch fetch reactions for all visible messages
        const msgIds = messages.map(m => m.id)
        const reactionPromises = msgIds.map(id =>
          fetch(`/api/messages/reactions?messageId=${id}`)
            .then(r => r.json())
            .then(d => ({ id, reactions: d.reactions || [] }))
            .catch(() => ({ id, reactions: [] }))
        )
        const results = await Promise.all(reactionPromises)
        const newReactions: Record<string, { id: string; user_id: string; emoji: string; user?: { username: string; profile_image: string | null } }[]> = {}
        results.forEach(r => {
          if (r.reactions.length > 0) {
            newReactions[r.id] = r.reactions
          }
        })
        setMessageReactions(prev => ({ ...prev, ...newReactions }))
      } catch {
        // Silently fail - reactions are optional
      }
    }
    fetchAllReactions()
  }, [messages.length > 0 ? messages[messages.length - 1]?.id : ''])

  const fetchConversations = useCallback(async () => {
    if (!user) return
    try {
      const res = await fetch(`/api/messages?userId=${user.id}`)
      const data = await res.json()
      if (res.ok) setConversations(data.conversations || [])
    } catch (err) {
      console.error('Fetch conversations error:', err)
    } finally {
      setLoading(false)
    }
  }, [user])

  const fetchMessages = useCallback(async () => {
    if (!user || !selectedChat) return
    try {
      const res = await fetch(`/api/messages?userId=${user.id}&otherUserId=${selectedChat}`)
      const data = await res.json()
      if (res.ok) setMessages(data.messages || [])
    } catch (err) {
      console.error('Fetch messages error:', err)
    }
  }, [user, selectedChat])

  // Mark messages as read by updating last_read_at
  const markMessagesAsRead = useCallback(async (otherUserId: string) => {
    if (!user || markedReadRef.current.has(otherUserId)) return
    try {
      const res = await fetch('/api/messages', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, otherUserId }),
      })
      if (res.ok) {
        markedReadRef.current.add(otherUserId)
        // Clear unread count in local conversations state
        setConversations(prev =>
          prev.map(c =>
            c.user.id === otherUserId ? { ...c, unreadCount: 0 } : c
          )
        )
      }
    } catch (err) {
      console.error('Mark messages as read error:', err)
    }
  }, [user])

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !user || !selectedChat || sendingMessage) return
    setSendingMessage(true)
    const msgText = newMessage.trim()
    setNewMessage('')

    // Optimistic update with proper temp ID
    const tempId = `temp-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const tempMsg: ChatMessage = {
      id: tempId,
      sender_id: user.id,
      receiver_id: selectedChat,
      message: msgText,
      seen: false,
      created_at: new Date().toISOString(),
      message_type: 'text',
    }
    setMessages(prev => [...prev, tempMsg])

    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender_id: user.id, receiver_id: selectedChat, message: msgText }),
      })
      const data = await res.json()
      if (res.ok && data.message) {
        // Replace temp message with server response, preserving the mapping by temp ID
        setMessages(prev => prev.map(m => m.id === tempId ? { ...data.message } : m))
        fetchConversations()
      } else {
        console.error('Send message failed:', data.error)
      }
    } catch (err) {
      console.error('Send message error:', err)
    }
    setSendingMessage(false)
  }

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      const chunks: BlobPart[] = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }

      mediaRecorder.onstop = async () => {
        // Stop all tracks to release microphone
        stream.getTracks().forEach(track => track.stop())

        const blob = new Blob(chunks, { type: 'audio/webm' })
        const duration = recordingElapsedTime

        if (duration < 1) {
          // Too short, discard
          return
        }

        // Upload and send
        await handleSendVoiceMessage(blob, duration)
      }

      mediaRecorderRef.current = mediaRecorder
      mediaRecorder.start(100) // Collect data every 100ms
      setIsRecording(true)
      setRecordingElapsedTime(0)
      recordingStartTimeRef.current = Date.now()

      // Start timer
      recordingTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordingStartTimeRef.current) / 1000)
        setRecordingElapsedTime(elapsed)
      }, 1000)
    } catch (err) {
      console.error('Microphone access error:', err)
    }
  }

  const handleCancelRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      // Stop without sending (onstop handler will check duration < 1)
      recordingStartTimeRef.current = Date.now() // Reset so duration is 0
      mediaRecorderRef.current.stop()
    }
    setIsRecording(false)
    setRecordingElapsedTime(0)
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current)
      recordingTimerRef.current = null
    }
  }

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    setIsRecording(false)
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current)
      recordingTimerRef.current = null
    }
  }

  const handleSendVoiceMessage = async (blob: Blob, duration: number) => {
    if (!user || !selectedChat || sendingMessage) return
    setSendingMessage(true)

    // Save duration before any async operations
    const savedDuration = duration

    try {
      // Upload audio blob
      const formData = new FormData()
      formData.append('file', blob, `voice-${Date.now()}.webm`)
      formData.append('userId', user.id)
      formData.append('bucket', 'audio')

      const uploadRes = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })
      const uploadData = await uploadRes.json()

      if (!uploadRes.ok || !uploadData.url) {
        console.error('Upload voice failed:', uploadData.error)
        setSendingMessage(false)
        return
      }

      const mediaUrl = uploadData.url

      // Optimistic update with proper temp ID and preserved duration
      const tempId = `temp-voice-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const tempMsg: ChatMessage = {
        id: tempId,
        sender_id: user.id,
        receiver_id: selectedChat,
        message: '🎤 Voice message',
        seen: false,
        created_at: new Date().toISOString(),
        message_type: 'voice',
        media_url: mediaUrl,
        duration: savedDuration,
      }
      setMessages(prev => [...prev, tempMsg])

      // Send message via API
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_id: user.id,
          receiver_id: selectedChat,
          message: 'Voice message',
          message_type: 'voice',
          media_url: mediaUrl,
          duration: savedDuration,
        }),
      })
      const data = await res.json()
      if (res.ok && data.message) {
        // Replace temp message with server response, preserving duration if server doesn't return it
        setMessages(prev => prev.map(m => {
          if (m.id !== tempId) return m
          return {
            ...data.message,
            // Preserve duration from local state if server response is missing it
            duration: data.message.duration ?? savedDuration,
            media_url: data.message.media_url ?? mediaUrl,
          }
        }))
        fetchConversations()
      } else {
        console.error('Send voice message failed:', data.error)
      }
    } catch (err) {
      console.error('Send voice message error:', err)
    }
    setSendingMessage(false)
  }

  const handleSearchUser = async (query: string) => {
    setSearchQuery(query)
    if (!query.trim()) { setSearchResults([]); return }
    try {
      const res = await fetch(`/api/users?username=${encodeURIComponent(query)}`)
      const data = await res.json()
      if (res.ok) setSearchResults((data.users || []).filter((u: { id: string }) => u.id !== user?.id))
    } catch (err) {
      console.error('Search user error:', err)
    }
  }

  const handleSelectChat = (userId: string) => {
    setSelectedChat(userId)
    // Reset the marked-read ref so we re-mark on open
    markedReadRef.current.delete(userId)
    setSearchQuery('')
    setSearchResults([])
    setConversations(prev => {
      if (prev.some(c => c.user.id === userId)) return prev
      const found = searchResults.find(u => u.id === userId)
      if (found) {
        return [{
          user: found,
          lastMessage: null,
          unreadCount: 0,
        }, ...prev]
      }
      return prev
    })
  }

  // ─── Long press handlers ────────────────────────────────────
  const handleTouchStart = (msg: ChatMessage, e: React.TouchEvent) => {
    longPressTimerRef.current = setTimeout(() => {
      const touch = e.touches[0]
      setContextMenuMsg(msg)
      setContextMenuPos({ x: touch.clientX, y: touch.clientY })
      setActiveReactionMsg(msg.id)
      setShowReactions(true)
      // Haptic feedback
      if (navigator.vibrate) navigator.vibrate(30)
    }, 500) // 500ms long press
  }

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  const handleContextMenu = (msg: ChatMessage, e: React.MouseEvent) => {
    e.preventDefault()
    setContextMenuMsg(msg)
    setContextMenuPos({ x: e.clientX, y: e.clientY })
    setActiveReactionMsg(msg.id)
    setShowReactions(true)
  }

  // ─── Reaction handler ───────────────────────────────────────
  const handleReactToMessage = async (emoji: string) => {
    if (!user || !contextMenuMsg) return
    setShowReactions(false)

    try {
      const res = await fetch('/api/messages/reactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message_id: contextMenuMsg.id,
          user_id: user.id,
          emoji,
        }),
      })
      const data = await res.json()

      // Update local reactions state
      setMessageReactions(prev => {
        const current = prev[contextMenuMsg.id] || []
        if (data.removed) {
          // Remove the reaction
          return {
            ...prev,
            [contextMenuMsg.id]: current.filter(r => !(r.user_id === user.id && r.emoji === emoji))
          }
        } else if (data.reaction) {
          // Add the reaction (remove any existing one from this user first to avoid duplicates)
          const filtered = current.filter(r => r.user_id !== user.id || r.emoji !== emoji)
          return {
            ...prev,
            [contextMenuMsg.id]: [...filtered, data.reaction]
          }
        }
        return prev
      })
    } catch (err) {
      console.error('React to message error:', err)
    }

    // Close after a brief delay so user can see the reaction was added
    setTimeout(() => {
      setContextMenuMsg(null)
      setActiveReactionMsg(null)
    }, 300)
  }

  // ─── Delete/unsend handlers ─────────────────────────────────
  const handleUnsendMessage = async () => {
    if (!user || !contextMenuMsg) return
    setConfirmUnsend(false)
    setContextMenuMsg(null)

    try {
      const res = await fetch('/api/messages', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message_id: contextMenuMsg.id,
          user_id: user.id,
          mode: 'unsend',
        }),
      })
      if (res.ok) {
        // Remove message from local state
        setMessages(prev => prev.filter(m => m.id !== contextMenuMsg.id))
      }
    } catch (err) {
      console.error('Unsend message error:', err)
    }
  }

  const handleDeleteForMe = async () => {
    if (!user || !contextMenuMsg) return
    setConfirmDeleteForMe(false)
    setContextMenuMsg(null)

    try {
      const res = await fetch('/api/messages', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message_id: contextMenuMsg.id,
          user_id: user.id,
          mode: 'delete_for_me',
        }),
      })
      if (res.ok) {
        // Remove message from local state
        setMessages(prev => prev.filter(m => m.id !== contextMenuMsg.id))
      }
    } catch (err) {
      console.error('Delete for me error:', err)
    }
  }

  // ─── Chat View ────────────────────────────────────────────────
  if (selectedChat) {
    const chatUser = conversations.find(c => c.user.id === selectedChat)?.user || (selectedChat === profileChatUser?.id ? profileChatUser : undefined)
    const chatUserName = chatUser?.username || searchResults.find(u => u.id === selectedChat)?.username || 'Chat'

    return (
    <>
    <div className="h-[calc(100vh-8rem)] flex flex-col relative">
        {/* Chat Header - FIXED at top */}
        <div className="flex-shrink-0 flex items-center gap-3 px-4 py-3 border-b border-border bg-background/80 backdrop-blur-sm">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              setSelectedChat(null)
              setMessages([])
            }}
            className="p-1.5 hover:bg-accent rounded-full transition-colors"
          >
            <BackIcon className="w-5 h-5" />
          </motion.button>
          <div className="w-9 h-9 rounded-full bg-muted overflow-hidden flex-shrink-0">
            {chatUser?.profile_image ? (
              <img src={chatUser.profile_image} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-sm font-medium text-muted-foreground">{chatUserName[0]?.toUpperCase()}</span>
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-sm font-semibold truncate block">{chatUserName}</span>
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
              <p className="text-[10px] text-green-600">Online</p>
            </div>
          </div>
          {/* Call Buttons */}
          <div className="flex items-center gap-1">
            {/* Audio Call */}
            <motion.button
              whileTap={{ scale: 0.85 }}
              onClick={() => startCall(selectedChat, 'audio', chatUserName, user?.profile_image || null, undefined, chatUser?.profile_image || null)}
              className="p-2 hover:bg-accent rounded-full transition-colors"
              title="Audio call"
            >
              <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-foreground">
                <path d="M22 16.92V19.92C22 20.48 21.56 20.93 21 20.97C20.17 21.03 19.35 20.99 18.55 20.84C16.87 20.51 15.29 19.83 13.9 18.85C12.62 17.96 11.51 16.87 10.62 15.59C9.64 14.2 8.96 12.62 8.63 10.94C8.48 10.14 8.44 9.32 8.5 8.49C8.54 7.93 8.99 7.5 9.55 7.5H12.55C13.02 7.5 13.42 7.84 13.49 8.3C13.55 8.74 13.66 9.17 13.81 9.58C13.93 9.9 13.85 10.26 13.6 10.5L12.31 11.79C13.13 13.3 14.39 14.56 15.9 15.38L17.19 14.09C17.43 13.85 17.79 13.77 18.11 13.89C18.52 14.04 18.95 14.15 19.39 14.21C19.86 14.28 20.2 14.68 20.2 15.15V16.92H22Z" fill="currentColor" />
              </svg>
            </motion.button>
            {/* Video Call */}
            <motion.button
              whileTap={{ scale: 0.85 }}
              onClick={() => startCall(selectedChat, 'video', chatUserName, user?.profile_image || null, undefined, chatUser?.profile_image || null)}
              className="p-2 hover:bg-accent rounded-full transition-colors"
              title="Video call"
            >
              <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-foreground">
                <path d="M23 7L16 12L23 17V7Z" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                <rect x="1" y="5" width="15" height="14" rx="2" stroke="currentColor" strokeWidth={1.5} />
              </svg>
            </motion.button>
          </div>
        </div>

        {/* Messages Area - ONLY scrollable section */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {messages.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-12 text-center"
            >
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-3">
                <SendIcon className="w-6 h-6 text-muted-foreground/40" />
              </div>
              <p className="text-sm text-muted-foreground">Send a message to start the conversation</p>
            </motion.div>
          )}
          {messages.map((msg) => {
            const isOwn = msg.sender_id === user?.id
            const isVoice = msg.message_type === 'voice' && msg.media_url
            const isCallLog = msg.message_type === 'call_audio' || msg.message_type === 'call_video'
            const isStoryReply = msg.message_type === 'story_reply'

            // Call log entries are centered system messages — no long-press
            if (isCallLog) {
              return <CallLogBubble key={msg.id} msg={msg} isOwn={isOwn} />
            }

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.2 }}
                className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  onTouchStart={(e) => handleTouchStart(msg, e)}
                  onTouchEnd={handleTouchEnd}
                  onTouchMove={handleTouchEnd}
                  onContextMenu={(e) => handleContextMenu(msg, e)}
                  className={`relative ${
                    isVoice ? 'min-w-[200px]' : isStoryReply ? 'max-w-[80%]' : 'max-w-[75%]'
                  } px-4 py-2.5 ${
                    isOwn
                      ? 'bg-foreground text-background rounded-2xl rounded-br-sm'
                      : 'bg-secondary text-secondary-foreground rounded-2xl rounded-bl-sm'
                  }`}
                >
                  {isStoryReply ? (
                    <StoryReplyBubble msg={msg} isOwn={isOwn} />
                  ) : isVoice ? (
                    <VoiceMessageBubble
                      mediaUrl={msg.media_url!}
                      duration={msg.duration || 0}
                      isOwn={isOwn}
                    />
                  ) : (
                    <p className="text-sm break-words leading-relaxed">{msg.message}</p>
                  )}

                  {/* Reactions display */}
                  {messageReactions[msg.id] && messageReactions[msg.id].length > 0 && (
                    <div className="flex flex-wrap gap-0.5 mt-1">
                      {Object.entries(
                        messageReactions[msg.id].reduce((acc, r) => {
                          acc[r.emoji] = (acc[r.emoji] || 0) + 1
                          return acc
                        }, {} as Record<string, number>)
                      ).map(([emoji, count]) => (
                        <span
                          key={emoji}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/10 text-xs cursor-pointer hover:bg-white/20"
                          onClick={() => {
                            // Toggle reaction on tap
                            setContextMenuMsg(msg)
                            handleReactToMessage(emoji)
                          }}
                        >
                          {emoji}{count > 1 ? <span className="text-[10px] opacity-60">{count}</span> : null}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Timestamp + read receipt */}
                  <div className={`flex items-center gap-1.5 mt-1 ${isOwn ? 'justify-end' : ''}`}>
                    <span className={`text-[10px] ${isOwn ? 'text-background/50' : 'text-muted-foreground'}`}>
                      {formatTime(msg.created_at)}
                    </span>
                    <ReadReceipt seen={msg.seen} isOwn={isOwn} />
                  </div>
                </div>
              </motion.div>
            )
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Reaction Picker Overlay */}
        <AnimatePresence>
          {showReactions && activeReactionMsg && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute left-0 right-0 bottom-16 z-50 flex justify-center"
              onClick={() => { setShowReactions(false); setActiveReactionMsg(null) }}
            >
              <div className="bg-foreground/95 backdrop-blur-xl rounded-full px-3 py-2 flex items-center gap-1 shadow-xl border border-border/20">
                {MSG_REACTION_EMOJIS.map(emoji => (
                  <motion.button
                    key={emoji}
                    whileTap={{ scale: 1.3 }}
                    onClick={(e) => { e.stopPropagation(); handleReactToMessage(emoji) }}
                    className="text-2xl p-1.5 hover:bg-white/10 rounded-full transition-colors"
                  >
                    {emoji}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Context Menu (Unsend / Delete for Me) */}
        <AnimatePresence>
          {contextMenuMsg && !showReactions && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50"
              onClick={() => setContextMenuMsg(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="absolute bg-background border border-border rounded-xl shadow-xl overflow-hidden min-w-[180px]"
                style={{
                  top: Math.min(contextMenuPos.y, (typeof window !== 'undefined' ? window.innerHeight : 800) - 200),
                  left: Math.min(contextMenuPos.x, (typeof window !== 'undefined' ? window.innerWidth : 400) - 200),
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {contextMenuMsg.sender_id === user?.id && (
                  <>
                    <button
                      onClick={() => { setConfirmUnsend(true) }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-500 hover:bg-accent transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Unsend
                    </button>
                    <button
                      onClick={() => { setConfirmDeleteForMe(true) }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm text-foreground/80 hover:bg-accent transition-colors border-t border-border"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                      </svg>
                      Delete for Me
                    </button>
                  </>
                )}
                {contextMenuMsg.sender_id !== user?.id && (
                  <button
                    onClick={() => { setConfirmDeleteForMe(true) }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-foreground/80 hover:bg-accent transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                    </svg>
                    Delete for Me
                  </button>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Unsend Confirmation */}
        <AlertDialog open={confirmUnsend} onOpenChange={setConfirmUnsend}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Unsend Message?</AlertDialogTitle>
              <AlertDialogDescription>
                This will remove the message for everyone. The other person won&apos;t be able to see it anymore.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleUnsendMessage} className="bg-red-600 text-white hover:bg-red-700 border-none">
                Unsend
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete for Me Confirmation */}
        <AlertDialog open={confirmDeleteForMe} onOpenChange={setConfirmDeleteForMe}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete for Me?</AlertDialogTitle>
              <AlertDialogDescription>
                This message will only be deleted from your chat. The other person will still be able to see it.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteForMe} className="bg-red-600 text-white hover:bg-red-700 border-none">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Message Input - FIXED at bottom */}
        <div className="flex-shrink-0 px-4 py-3 border-t border-border bg-background">
          <AnimatePresence mode="wait">
            {isRecording ? (
              <RecordingIndicator
                elapsedTime={recordingElapsedTime}
                onCancel={handleCancelRecording}
                onStop={handleStopRecording}
              />
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2"
              >
                <input
                  ref={inputRef}
                  value={newMessage}
                  onChange={e => setNewMessage(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                  placeholder="Type a message..."
                  className="flex-1 px-4 py-2.5 bg-secondary rounded-full text-sm outline-none focus:ring-2 focus:ring-ring transition-shadow placeholder:text-muted-foreground"
                />
                {newMessage.trim() ? (
                  <motion.button
                    whileTap={{ scale: 0.85 }}
                    onClick={handleSendMessage}
                    disabled={sendingMessage}
                    className="p-2.5 bg-foreground rounded-full disabled:opacity-30 transition-opacity"
                  >
                    <SendIcon className="w-4 h-4 text-background" />
                  </motion.button>
                ) : (
                  <motion.button
                    whileTap={{ scale: 0.85 }}
                    onClick={handleStartRecording}
                    className="p-2.5 bg-foreground rounded-full transition-opacity hover:opacity-90"
                  >
                    <MicIcon className="w-4 h-4 text-background" />
                  </motion.button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

    </>
    )
  }

  // ─── Conversations List ───────────────────────────────────────
  return (
    <div className="min-h-[calc(100vh-8rem)]">
      <div className="px-4 pt-4">
        <h2 className="text-lg font-bold mb-3">Messages</h2>

        {/* Search User */}
        <div className="relative mb-4">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={searchQuery}
            onChange={e => handleSearchUser(e.target.value)}
            placeholder="Search for people..."
            className="w-full pl-10 pr-4 py-2.5 bg-secondary rounded-xl text-sm outline-none focus:ring-2 focus:ring-ring transition-shadow placeholder:text-muted-foreground"
          />
        </div>

        {/* Search Results */}
        <AnimatePresence>
          {searchResults.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-4 space-y-1 overflow-hidden"
            >
              {searchResults.map((u) => (
                <button
                  key={u.id}
                  onClick={() => handleSelectChat(u.id)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-accent transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-muted overflow-hidden flex-shrink-0">
                    {u.profile_image ? (
                      <img src={u.profile_image} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <span className="text-sm font-medium text-muted-foreground">{u.username?.[0]?.toUpperCase()}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-sm font-semibold truncate">{u.username}</p>
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Conversations */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-muted border-t-foreground rounded-full animate-spin" />
        </div>
      ) : conversations.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-16 text-center px-6"
        >
          <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-4">
            <svg className="w-10 h-10 text-muted-foreground/40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.2}>
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h3 className="font-semibold text-lg mb-1">No messages yet</h3>
          <p className="text-sm text-muted-foreground max-w-[240px]">Search for people above to start a conversation</p>
        </motion.div>
      ) : (
        <div className="divide-y divide-border/50">
          {conversations.map((conv) => (
            <motion.button
              key={conv.conversation_id || conv.user.id}
              onClick={() => handleSelectChat(conv.user.id)}
              whileTap={{ scale: 0.98 }}
              className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-accent transition-colors"
            >
              <div className="relative flex-shrink-0">
                <div className="w-12 h-12 rounded-full bg-muted overflow-hidden">
                  {conv.user.profile_image ? (
                    <img src={conv.user.profile_image} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-sm font-medium text-muted-foreground">{conv.user.username?.[0]?.toUpperCase()}</span>
                    </div>
                  )}
                </div>
                {conv.unreadCount > 0 && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 -right-1 min-w-[20px] h-5 bg-foreground text-background rounded-full flex items-center justify-center px-1"
                  >
                    <span className="text-[10px] font-bold">{conv.unreadCount}</span>
                  </motion.div>
                )}
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold truncate">{conv.user.username}</span>
                  {conv.lastMessage && (
                    <span className="text-[10px] text-muted-foreground flex-shrink-0">{formatTime(conv.lastMessage.created_at)}</span>
                  )}
                </div>
                {conv.lastMessage && (
                  <p className={`text-xs truncate mt-0.5 ${conv.unreadCount > 0 ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>
                    {conv.lastMessage.message_type === 'story_reply'
                      ? (conv.lastMessage.sender_id === user?.id ? 'You replied to a story' : 'Replied to your story')
                      : <>{conv.lastMessage.sender_id === user?.id && 'You: '}{conv.lastMessage.message}</>
                    }
                  </p>
                )}
              </div>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  )
}
