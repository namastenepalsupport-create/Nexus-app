'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { BackIcon, SearchIcon, SendIcon } from './nexus-icons'
import { supabase } from '@/lib/supabase'

interface Conversation {
  user: { id: string; username: string; profile_image: string | null }
  lastMessage: { message: string; created_at: string; sender_id: string; seen: boolean } | null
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

export function MessagesScreen() {
  const { user } = useAuthStore()
  const { navigateTo } = useAppStore()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedChat, setSelectedChat] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sendingMessage, setSendingMessage] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<{ id: string; username: string; profile_image: string | null }[]>([])
  const [showTyping, setShowTyping] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Fetch conversations on mount
  useEffect(() => {
    if (user) fetchConversations()
  }, [user])

  // Fetch messages when selecting a chat
  useEffect(() => {
    if (selectedChat) fetchMessages()
  }, [selectedChat])

  // Realtime subscription for new messages
  useEffect(() => {
    if (!user || !selectedChat) return
    const channel = supabase
      .channel('messages-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `or(and(sender_id.eq.${user.id},receiver_id.eq.${selectedChat}),and(sender_id.eq.${selectedChat},receiver_id.eq.${user.id}))`
      }, (payload: { new: ChatMessage }) => {
        setMessages(prev => {
          // Avoid duplicates (optimistic messages may already exist)
          if (prev.some(m => m.id === payload.new.id)) return prev
          return [...prev, payload.new]
        })
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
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

  // Typing indicator simulation
  useEffect(() => {
    if (!selectedChat || !newMessage.trim()) {
      setShowTyping(false)
      return
    }
    const timer = setTimeout(() => setShowTyping(false), 1500)
    setShowTyping(true)
    return () => clearTimeout(timer)
  }, [newMessage, selectedChat])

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

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !user || !selectedChat || sendingMessage) return
    setSendingMessage(true)
    const msgText = newMessage.trim()
    setNewMessage('')

    // Optimistic update
    const tempMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      sender_id: user.id,
      receiver_id: selectedChat,
      message: msgText,
      seen: false,
      created_at: new Date().toISOString(),
    }
    setMessages(prev => [...prev, tempMsg])

    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender_id: user.id, receiver_id: selectedChat, message: msgText }),
      })
      const data = await res.json()
      if (res.ok) {
        setMessages(prev => prev.map(m => m.id === tempMsg.id ? data.message : m))
        // Refresh conversations to update last message
        fetchConversations()
      } else {
        // Remove optimistic message on error
        setMessages(prev => prev.filter(m => m.id !== tempMsg.id))
        setNewMessage(msgText)
      }
    } catch (err) {
      console.error('Send message error:', err)
      setMessages(prev => prev.filter(m => m.id !== tempMsg.id))
      setNewMessage(msgText)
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
    setSearchQuery('')
    setSearchResults([])
  }

  // ─── Chat View ────────────────────────────────────────────────
  if (selectedChat) {
    const chatUser = conversations.find(c => c.user.id === selectedChat)?.user
    const chatUserName = chatUser?.username || 'Chat'

    return (
      <div className="min-h-[calc(100vh-8rem)] flex flex-col">
        {/* Chat Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-100 bg-white">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => setSelectedChat(null)}
            className="p-1.5 hover:bg-neutral-100 rounded-full transition-colors"
          >
            <BackIcon className="w-5 h-5" />
          </motion.button>
          <div className="w-9 h-9 rounded-full bg-neutral-100 overflow-hidden flex-shrink-0">
            {chatUser?.profile_image ? (
              <img src={chatUser.profile_image} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-sm font-medium text-neutral-500">{chatUserName[0]?.toUpperCase()}</span>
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
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {messages.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-12 text-center"
            >
              <div className="w-16 h-16 rounded-full bg-neutral-100 flex items-center justify-center mb-3">
                <SendIcon className="w-6 h-6 text-neutral-300" />
              </div>
              <p className="text-sm text-neutral-400">Send a message to start the conversation</p>
            </motion.div>
          )}
          {messages.map((msg) => {
            const isOwn = msg.sender_id === user?.id
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.2 }}
                className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[75%] px-4 py-2.5 ${
                    isOwn
                      ? 'bg-black text-white rounded-2xl rounded-br-sm'
                      : 'bg-neutral-100 text-neutral-800 rounded-2xl rounded-bl-sm'
                  }`}
                >
                  <p className="text-sm break-words leading-relaxed">{msg.message}</p>
                  <div className={`flex items-center gap-1.5 mt-1 ${isOwn ? 'justify-end' : ''}`}>
                    <span className={`text-[10px] ${isOwn ? 'text-white/50' : 'text-neutral-400'}`}>
                      {formatTime(msg.created_at)}
                    </span>
                    {isOwn && (
                      <svg
                        className={`w-3.5 h-3.5 ${msg.seen ? 'text-blue-300' : 'text-white/30'}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        {msg.seen ? (
                          <>
                            <path d="M1 12l5 5L18 5" />
                            <path d="M7 12l5 5L24 5" />
                          </>
                        ) : (
                          <path d="M3 12l5 5L19 5" />
                        )}
                      </svg>
                    )}
                  </div>
                </div>
              </motion.div>
            )
          })}

          {/* Typing Indicator */}
          <AnimatePresence>
            {showTyping && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="flex justify-start"
              >
                <div className="bg-neutral-100 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1">
                  <motion.div
                    className="w-1.5 h-1.5 bg-neutral-400 rounded-full"
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
                  />
                  <motion.div
                    className="w-1.5 h-1.5 bg-neutral-400 rounded-full"
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: 0.15 }}
                  />
                  <motion.div
                    className="w-1.5 h-1.5 bg-neutral-400 rounded-full"
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: 0.3 }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="px-4 py-3 border-t border-neutral-100 bg-white">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              value={newMessage}
              onChange={e => setNewMessage(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
              placeholder="Type a message..."
              className="flex-1 px-4 py-2.5 bg-neutral-100 rounded-full text-sm outline-none focus:ring-2 focus:ring-black/10 transition-shadow placeholder:text-neutral-400"
            />
            <motion.button
              whileTap={{ scale: 0.85 }}
              onClick={handleSendMessage}
              disabled={!newMessage.trim() || sendingMessage}
              className="p-2.5 bg-black rounded-full disabled:opacity-30 transition-opacity"
            >
              <SendIcon className="w-4 h-4 text-white" />
            </motion.button>
          </div>
        </div>
      </div>
    )
  }

  // ─── Conversations List ───────────────────────────────────────
  return (
    <div className="min-h-[calc(100vh-8rem)]">
      <div className="px-4 pt-4">
        <h2 className="text-lg font-bold mb-3">Messages</h2>

        {/* Search User */}
        <div className="relative mb-4">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            value={searchQuery}
            onChange={e => handleSearchUser(e.target.value)}
            placeholder="Search for people..."
            className="w-full pl-10 pr-4 py-2.5 bg-neutral-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-black/10 transition-shadow placeholder:text-neutral-400"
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
                  className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-neutral-50 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-neutral-100 overflow-hidden flex-shrink-0">
                    {u.profile_image ? (
                      <img src={u.profile_image} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <span className="text-sm font-medium text-neutral-500">{u.username?.[0]?.toUpperCase()}</span>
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
          <div className="w-6 h-6 border-2 border-neutral-200 border-t-black rounded-full animate-spin" />
        </div>
      ) : conversations.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-16 text-center px-6"
        >
          <div className="w-20 h-20 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
            <svg className="w-10 h-10 text-neutral-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.2}>
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h3 className="font-semibold text-lg mb-1">No messages yet</h3>
          <p className="text-sm text-neutral-400 max-w-[240px]">Search for people above to start a conversation</p>
        </motion.div>
      ) : (
        <div className="divide-y divide-neutral-50">
          {conversations.map((conv) => (
            <motion.button
              key={conv.user.id}
              onClick={() => handleSelectChat(conv.user.id)}
              whileTap={{ scale: 0.98 }}
              className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-neutral-50 transition-colors"
            >
              <div className="relative flex-shrink-0">
                <div className="w-12 h-12 rounded-full bg-neutral-100 overflow-hidden">
                  {conv.user.profile_image ? (
                    <img src={conv.user.profile_image} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-sm font-medium text-neutral-500">{conv.user.username?.[0]?.toUpperCase()}</span>
                    </div>
                  )}
                </div>
                {conv.unreadCount > 0 && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 -right-1 min-w-[20px] h-5 bg-black text-white rounded-full flex items-center justify-center px-1"
                  >
                    <span className="text-[10px] font-bold">{conv.unreadCount}</span>
                  </motion.div>
                )}
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold truncate">{conv.user.username}</span>
                  {conv.lastMessage && (
                    <span className="text-[10px] text-neutral-400 flex-shrink-0">{formatTime(conv.lastMessage.created_at)}</span>
                  )}
                </div>
                {conv.lastMessage && (
                  <p className={`text-xs truncate mt-0.5 ${conv.unreadCount > 0 ? 'font-medium text-neutral-800' : 'text-neutral-400'}`}>
                    {conv.lastMessage.sender_id === user?.id && 'You: '}{conv.lastMessage.message}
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
