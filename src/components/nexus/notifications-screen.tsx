'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { HeartIcon, CommentIcon, MessageIcon } from './nexus-icons'

interface NotificationActor {
  id: string
  username: string
  profile_image: string | null
}

interface Notification {
  id: string
  user_id: string
  type: 'like' | 'comment' | 'follow' | 'message'
  reference_id: string | null
  actor_id: string | null
  read: boolean
  created_at: string
  actor?: NotificationActor
}

function formatTimeAgo(date: string) {
  const now = new Date()
  const past = new Date(date)
  const diff = now.getTime() - past.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)
  const weeks = Math.floor(days / 7)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`
  if (weeks < 4) return `${weeks}w ago`
  return past.toLocaleDateString()
}

function LikeNotifIcon({ className }: { className?: string }) {
  return <HeartIcon filled className={className || 'w-4 h-4 text-red-500'} />
}

function CommentNotifIcon({ className }: { className?: string }) {
  return <CommentIcon className={className || 'w-4 h-4 text-neutral-700'} />
}

function FollowNotifIcon({ className }: { className?: string }) {
  return (
    <svg className={className || 'w-4 h-4 text-black'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="8.5" cy="7" r="4" />
      <line x1="20" y1="8" x2="20" y2="14" />
      <line x1="23" y1="11" x2="17" y2="11" />
    </svg>
  )
}

function MessageNotifIcon({ className }: { className?: string }) {
  return <MessageIcon className={className || 'w-4 h-4 text-neutral-700'} />
}

const notificationIcons: Record<string, React.FC<{ className?: string }>> = {
  like: LikeNotifIcon,
  comment: CommentNotifIcon,
  follow: FollowNotifIcon,
  message: MessageNotifIcon,
}

const notificationText: Record<string, string> = {
  like: 'liked your post',
  comment: 'commented on your post',
  follow: 'started following you',
  message: 'sent you a message',
}

export function NotificationsScreen() {
  const { user } = useAuthStore()
  const { navigateTo } = useAppStore()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const hasAutoMarked = useRef(false)

  const fetchNotifications = useCallback(async () => {
    if (!user) return
    try {
      const res = await fetch(`/api/notifications?userId=${user.id}`)
      const data = await res.json()
      if (res.ok) setNotifications(data.notifications || [])
    } catch (err) {
      console.error('Fetch notifications error:', err)
    } finally {
      setLoading(false)
    }
  }, [user])

  // Fetch notifications on mount / when user changes
  useEffect(() => {
    if (user) {
      hasAutoMarked.current = false
      fetchNotifications()
    }
  }, [user, fetchNotifications])

  const handleMarkRead = useCallback(async (notifId?: string) => {
    if (!user) return
    try {
      await fetch('/api/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          notificationId: notifId || undefined,
          markAll: !notifId,
        }),
      })
      if (notifId) {
        setNotifications(prev => prev.map(n => n.id === notifId ? { ...n, read: true } : n))
      } else {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })))
      }
    } catch (err) {
      console.error('Mark read error:', err)
    }
  }, [user])

  // Auto-mark all as read after viewing (1.5s delay, once per visit)
  useEffect(() => {
    if (!loading && !hasAutoMarked.current && notifications.some(n => !n.read)) {
      const timer = setTimeout(() => {
        hasAutoMarked.current = true
        handleMarkRead()
      }, 1500)
      return () => clearTimeout(timer)
    }
  }, [loading, notifications, handleMarkRead])

  const handleNotificationClick = (notif: Notification) => {
    if (!notif.read) handleMarkRead(notif.id)
    if (notif.type === 'follow' && notif.actor_id) {
      navigateTo('user-profile', { userId: notif.actor_id })
    } else if (notif.type === 'message' && notif.actor_id) {
      navigateTo('messages')
    } else if (notif.type === 'like' && notif.reference_id) {
      navigateTo('post-detail', { postId: notif.reference_id })
    } else if (notif.type === 'comment' && notif.reference_id) {
      navigateTo('post-detail', { postId: notif.reference_id })
    }
  }

  const unreadCount = notifications.filter(n => !n.read).length

  return (
    <div className="min-h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold">Notifications</h2>
          {unreadCount > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="min-w-[20px] h-5 bg-black text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1.5"
            >
              {unreadCount}
            </motion.span>
          )}
        </div>
        {unreadCount > 0 && (
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => handleMarkRead()}
            className="text-xs text-neutral-500 hover:text-black transition-colors font-medium"
          >
            Mark all read
          </motion.button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-neutral-200 border-t-black rounded-full animate-spin" />
        </div>
      ) : notifications.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col items-center justify-center py-20 text-center px-6"
        >
          <div className="w-20 h-20 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
            <HeartIcon className="w-10 h-10 text-neutral-300" />
          </div>
          <h3 className="font-semibold text-lg mb-1">No notifications</h3>
          <p className="text-sm text-neutral-400 max-w-[260px]">
            When someone interacts with your posts, you&apos;ll see it here
          </p>
        </motion.div>
      ) : (
        <div className="divide-y divide-neutral-50">
          <AnimatePresence initial={false}>
            {notifications.map((notif, index) => {
              const Icon = notificationIcons[notif.type]
              return (
                <motion.button
                  key={notif.id}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.03, duration: 0.25 }}
                  onClick={() => handleNotificationClick(notif)}
                  className={`w-full flex items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-neutral-50 active:bg-neutral-100 ${
                    !notif.read ? 'bg-neutral-50/80' : ''
                  }`}
                >
                  {/* Avatar + Type Icon */}
                  <div className="relative flex-shrink-0">
                    <div className="w-11 h-11 rounded-full bg-neutral-100 overflow-hidden">
                      {notif.actor?.profile_image ? (
                        <img src={notif.actor.profile_image} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="text-sm font-medium text-neutral-500">
                            {notif.actor?.username?.[0]?.toUpperCase()}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-white rounded-full flex items-center justify-center shadow-sm">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 pt-0.5">
                    <p className="text-sm leading-snug">
                      <span className="font-semibold">{notif.actor?.username}</span>{' '}
                      <span className="text-neutral-600">{notificationText[notif.type]}</span>
                    </p>
                    <span className="text-[10px] text-neutral-400 mt-0.5 block">
                      {formatTimeAgo(notif.created_at)}
                    </span>
                  </div>

                  {/* Unread Indicator */}
                  {!notif.read && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="w-2 h-2 bg-black rounded-full mt-2 flex-shrink-0"
                    />
                  )}
                </motion.button>
              )
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
