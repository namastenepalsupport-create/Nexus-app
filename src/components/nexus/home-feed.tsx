'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { HeartIcon, CommentIcon, ShareIcon, BookmarkIcon, MoreIcon, NexusLogo } from './nexus-icons'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { StoryGroup } from '@/types'
import { StoryViewer } from './story-viewer'

interface Post {
  id: string
  user_id: string
  media_url: string | null
  caption: string | null
  type: 'image' | 'video' | 'text'
  likes_count: number
  comments_count: number
  created_at: string
  music_video_id?: string | null
  music_title?: string | null
  music_artist?: string | null
  location?: string | null
  user?: {
    id: string
    username: string
    profile_image: string | null
  }
  is_liked?: boolean
  is_saved?: boolean
  comment_restriction?: 'everyone' | 'followers' | 'off'
}

function truncateTitle(title: string, maxLen = 25): string {
  if (!title) return 'Music'
  // Remove YouTube suffixes like "- Official Music Video", "(Official)", etc.
  let cleaned = title
    .replace(/\s*[\(\[](official|music video|lyric|audio|hd|4k|slowed|reverb|remix|cover|full song)[\)\]]/gi, '')
    .replace(/\s*[-|–]\s*(official|music video|lyric video|audio|full song).*$/gi, '')
    .replace(/\s*[\(\[](slowed\s*\+\s*reverb|reverb|slowed)[\)\]]/gi, '')
    .trim()
  if (cleaned.length > maxLen) {
    cleaned = cleaned.substring(0, maxLen).trim() + '...'
  }
  return cleaned
}

function formatTimeAgo(date: string) {
  const now = new Date()
  const past = new Date(date)
  const diff = now.getTime() - past.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  if (hours < 24) return `${hours}h`
  if (days < 7) return `${days}d`
  return past.toLocaleDateString()
}

function formatCount(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return n.toString()
}

function PostSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="w-9 h-9 bg-neutral-200 rounded-full" />
        <div className="flex-1">
          <div className="h-3 bg-neutral-200 rounded w-24" />
        </div>
      </div>
      <div className="w-full aspect-square bg-neutral-200" />
      <div className="px-4 py-3 space-y-2">
        <div className="h-3 bg-neutral-200 rounded w-32" />
        <div className="h-3 bg-neutral-200 rounded w-48" />
      </div>
    </div>
  )
}

function CommentsDialog({ postId, onClose }: { postId: string; onClose: () => void }) {
  const { user } = useAuthStore()
  const [comments, setComments] = useState<any[]>([])
  const [newComment, setNewComment] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [replyTo, setReplyTo] = useState<{ commentId: string; username: string } | null>(null)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [contextMenu, setContextMenu] = useState<{ commentId: string; x: number; y: number } | null>(null)
  const [repliesMap, setRepliesMap] = useState<Record<string, any[]>>({})
  const [repliesLoaded, setRepliesLoaded] = useState<Record<string, boolean>>({})
  const [repliesExpanded, setRepliesExpanded] = useState<Record<string, boolean>>({})
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    fetchComments()
  }, [postId])

  // Close context menu on any click
  useEffect(() => {
    const handler = () => setContextMenu(null)
    window.addEventListener('click', handler)
    return () => window.removeEventListener('click', handler)
  }, [])

  const fetchComments = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/comments?postId=${postId}`)
      const data = await res.json()
      if (res.ok) setComments(data.comments || [])
    } catch (err) {
      console.error('Fetch comments error:', err)
    } finally {
      setLoading(false)
    }
  }, [postId])

  const fetchReplies = useCallback(async (commentId: string) => {
    if (repliesLoaded[commentId]) return
    try {
      const res = await fetch(`/api/comments?postId=${postId}&parent_id=${commentId}`)
      const data = await res.json()
      if (res.ok) {
        setRepliesMap(prev => ({ ...prev, [commentId]: data.comments || [] }))
        setRepliesLoaded(prev => ({ ...prev, [commentId]: true }))
      }
    } catch (err) {
      console.error('Fetch replies error:', err)
    }
  }, [postId, repliesLoaded])

  const handleSubmit = async () => {
    if (!newComment.trim() || !user || submitting) return
    setSubmitting(true)
    try {
      const body: Record<string, string> = { post_id: postId, user_id: user.id, comment_text: newComment.trim() }
      if (replyTo) {
        body.parent_id = replyTo.commentId
      }
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (res.ok) {
        if (replyTo) {
          // Add reply to repliesMap
          setRepliesMap(prev => ({
            ...prev,
            [replyTo.commentId]: [...(prev[replyTo.commentId] || []), data.comment],
          }))
          // Update reply count in parent comment
          setComments(prev => prev.map(c =>
            c.id === replyTo.commentId
              ? { ...c, reply_count: (c.reply_count || 0) + 1 }
              : c
          ))
          // Make sure replies are shown
          setRepliesLoaded(prev => ({ ...prev, [replyTo.commentId]: true }))
          setRepliesExpanded(prev => ({ ...prev, [replyTo.commentId]: true }))
        } else {
          setComments(prev => [...prev, data.comment])
        }
        setNewComment('')
        setReplyTo(null)
      }
    } catch (err) {
      console.error('Submit comment error:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = async (commentId: string) => {
    if (!editText.trim() || !user || savingEdit) return
    setSavingEdit(true)
    try {
      const res = await fetch('/api/comments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comment_id: commentId, user_id: user.id, comment_text: editText.trim() }),
      })
      const data = await res.json()
      if (res.ok) {
        // Update in top-level comments
        setComments(prev => prev.map(c => c.id === commentId ? { ...c, comment_text: editText.trim() } : c))
        // Update in replies
        setRepliesMap(prev => {
          const updated = { ...prev }
          for (const parentId of Object.keys(updated)) {
            updated[parentId] = updated[parentId].map(r => r.id === commentId ? { ...r, comment_text: editText.trim() } : r)
          }
          return updated
        })
        setEditingCommentId(null)
        setEditText('')
        setContextMenu(null)
      }
    } catch (err) {
      console.error('Edit comment error:', err)
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDelete = async (commentId: string) => {
    if (!user || deletingId) return
    setDeletingId(commentId)
    try {
      const res = await fetch('/api/comments', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comment_id: commentId, user_id: user.id }),
      })
      if (res.ok) {
        // Remove from top-level comments
        setComments(prev => prev.filter(c => c.id !== commentId))
        // Remove from replies
        setRepliesMap(prev => {
          const updated = { ...prev }
          for (const parentId of Object.keys(updated)) {
            if (updated[parentId].some(r => r.id === commentId)) {
              updated[parentId] = updated[parentId].filter(r => r.id !== commentId)
              // Also decrement reply count on parent
              setComments(prevComments => prevComments.map(c =>
                c.id === parentId
                  ? { ...c, reply_count: Math.max((c.reply_count || 1) - 1, 0) }
                  : c
              ))
            }
          }
          return updated
        })
        setContextMenu(null)
      }
    } catch (err) {
      console.error('Delete comment error:', err)
    } finally {
      setDeletingId(null)
    }
  }

  // Long-press handlers for comment
  const handleTouchStart = (comment: any, e: React.TouchEvent) => {
    if (comment.user_id !== user?.id) return
    longPressTimerRef.current = setTimeout(() => {
      const touch = e.touches[0]
      setContextMenu({ commentId: comment.id, x: touch.clientX, y: touch.clientY })
    }, 500)
  }

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  const handleTouchMove = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  const handleContextMenu = (comment: any, e: React.MouseEvent) => {
    if (comment.user_id !== user?.id) return
    e.preventDefault()
    setContextMenu({ commentId: comment.id, x: e.clientX, y: e.clientY })
  }

  const startReply = (comment: any) => {
    setReplyTo({ commentId: comment.id, username: comment.user?.username || 'user' })
    inputRef.current?.focus()
  }

  const cancelReply = () => {
    setReplyTo(null)
  }

  const startEdit = (comment: any) => {
    setEditingCommentId(comment.id)
    setEditText(comment.comment_text)
    setContextMenu(null)
  }

  const cancelEdit = () => {
    setEditingCommentId(null)
    setEditText('')
  }

  // Render a single comment (used for both top-level and replies)
  const renderComment = (comment: any, isReply = false) => {
    const isEditing = editingCommentId === comment.id

    return (
      <div
        key={comment.id}
        onTouchStart={(e) => handleTouchStart(comment, e)}
        onTouchEnd={handleTouchEnd}
        onTouchMove={handleTouchMove}
        onContextMenu={(e) => handleContextMenu(comment, e)}
        className="flex gap-2"
      >
        <div className={`${isReply ? 'w-6 h-6' : 'w-8 h-8'} rounded-full bg-neutral-100 overflow-hidden flex-shrink-0`}>
          {comment.user?.profile_image ? (
            <img src={comment.user.profile_image} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className={`${isReply ? 'text-[8px]' : 'text-[10px]'} text-neutral-500`}>
                {comment.user?.username?.[0]?.toUpperCase()}
              </span>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <span className={`${isReply ? 'text-[11px]' : 'text-xs'} font-semibold`}>
            {comment.user?.username}
          </span>
          {isEditing ? (
            <div className="mt-1">
              <input
                value={editText}
                onChange={e => setEditText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleEdit(comment.id)
                  if (e.key === 'Escape') cancelEdit()
                }}
                className="w-full text-sm outline-none border-b border-black bg-transparent pb-1"
                autoFocus
              />
              <div className="flex gap-2 mt-1.5">
                <button
                  onClick={() => handleEdit(comment.id)}
                  disabled={!editText.trim() || savingEdit}
                  className="text-xs font-semibold text-black disabled:opacity-30"
                >
                  {savingEdit ? 'Saving...' : 'Save'}
                </button>
                <button onClick={cancelEdit} className="text-xs text-neutral-500">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className={`${isReply ? 'text-xs' : 'text-sm'} text-neutral-700 mt-0.5 break-words`}>
                {comment.comment_text}
              </p>
              <div className="flex items-center gap-3 mt-0.5">
                <span className="text-[10px] text-neutral-400">{formatTimeAgo(comment.created_at)}</span>
                {user && (
                  <button
                    onClick={() => startReply(comment)}
                    className="text-[10px] text-neutral-400 font-semibold hover:text-neutral-600 transition-colors"
                  >
                    Reply
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="bg-white rounded-t-2xl w-full max-w-lg max-h-[70vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-100">
          <h3 className="font-semibold text-sm">Comments</h3>
          <button onClick={onClose} className="p-1 hover:bg-neutral-100 rounded-full transition-colors">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Comments list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="animate-pulse flex gap-3">
                  <div className="w-8 h-8 bg-neutral-200 rounded-full flex-shrink-0" />
                  <div className="flex-1 space-y-1">
                    <div className="h-3 bg-neutral-200 rounded w-20" />
                    <div className="h-3 bg-neutral-200 rounded w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : comments.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                <CommentIcon className="w-7 h-7 text-neutral-300" />
              </div>
              <p className="text-neutral-400 text-sm">No comments yet</p>
              <p className="text-neutral-300 text-xs mt-1">Be the first to comment</p>
            </div>
          ) : (
            comments.map((comment: any) => (
              <div key={comment.id}>
                {renderComment(comment)}

                {/* Reply thread */}
                {comment.reply_count > 0 && (
                  <div className="ml-4 pl-4 border-l-2 border-neutral-200 mt-2">
                    {/* View replies button */}
                    {!repliesLoaded[comment.id] && (
                      <button
                        onClick={() => fetchReplies(comment.id)}
                        className="text-xs text-neutral-500 font-medium mb-2 hover:text-neutral-700 transition-colors"
                      >
                        View {comment.reply_count} {comment.reply_count === 1 ? 'reply' : 'replies'}
                      </button>
                    )}

                    {/* Show loaded replies */}
                    {repliesLoaded[comment.id] && repliesMap[comment.id] && (
                      <>
                        {(repliesExpanded[comment.id]
                          ? repliesMap[comment.id]
                          : repliesMap[comment.id].slice(0, 2)
                        ).map((reply: any) => renderComment(reply, true))}

                        {/* View more replies button */}
                        {repliesMap[comment.id].length > 2 && !repliesExpanded[comment.id] && (
                          <button
                            onClick={() => setRepliesExpanded(prev => ({ ...prev, [comment.id]: true }))}
                            className="text-xs text-neutral-500 font-medium mt-1 hover:text-neutral-700 transition-colors"
                          >
                            View more replies
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* If replies are loaded but empty (shouldn't happen, but safety) */}
                {repliesLoaded[comment.id] && repliesMap[comment.id]?.length === 0 && comment.reply_count > 0 && (
                  <div className="ml-4 pl-4 border-l-2 border-neutral-200 mt-2">
                    <span className="text-xs text-neutral-400">Replies deleted</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Reply indicator */}
        {replyTo && (
          <div className="px-4 py-2 bg-neutral-50 border-t border-neutral-100 flex items-center gap-2">
            <span className="text-xs text-neutral-500">
              Replying to <span className="font-semibold text-neutral-700">@{replyTo.username}</span>
            </span>
            <button onClick={cancelReply} className="ml-auto p-0.5 hover:bg-neutral-200 rounded-full transition-colors">
              <svg className="w-3.5 h-3.5 text-neutral-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        )}

        {/* Comment input */}
        {user && (
          <div className="p-4 border-t border-neutral-100 flex gap-3 items-center">
            <div className="w-8 h-8 rounded-full bg-neutral-100 overflow-hidden flex-shrink-0">
              {user.profile_image ? (
                <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <span className="text-[10px] text-neutral-500">{user.username?.[0]?.toUpperCase()}</span>
                </div>
              )}
            </div>
            <input
              ref={inputRef}
              value={newComment}
              onChange={e => setNewComment(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSubmit()}
              placeholder={replyTo ? `Reply to @${replyTo.username}...` : 'Add a comment...'}
              className="flex-1 text-sm outline-none bg-transparent placeholder:text-neutral-400"
            />
            <button
              onClick={handleSubmit}
              disabled={!newComment.trim() || submitting}
              className="text-sm font-semibold text-black disabled:opacity-30 transition-opacity"
            >
              Post
            </button>
          </div>
        )}
      </motion.div>

      {/* Context menu for own comments */}
      <AnimatePresence>
        {contextMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.12 }}
            className="fixed z-[200] bg-white rounded-xl shadow-lg border border-neutral-200 py-1 min-w-[140px] overflow-hidden"
            style={{
              left: Math.min(contextMenu.x, window.innerWidth - 160),
              top: Math.min(contextMenu.y - 10, window.innerHeight - 100),
            }}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => {
                const comment = comments.find(c => c.id === contextMenu.commentId)
                  || Object.values(repliesMap).flat().find(r => r.id === contextMenu.commentId)
                if (comment) startEdit(comment)
              }}
              className="w-full flex items-center gap-2.5 px-4 py-2.5 hover:bg-neutral-50 transition-colors text-left"
            >
              <svg className="w-4 h-4 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
              </svg>
              <span className="text-sm">Edit</span>
            </button>
            <button
              onClick={() => handleDelete(contextMenu.commentId)}
              disabled={deletingId === contextMenu.commentId}
              className="w-full flex items-center gap-2.5 px-4 py-2.5 hover:bg-red-50 transition-colors text-left disabled:opacity-50"
            >
              <svg className="w-4 h-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
              </svg>
              <span className="text-sm text-red-500">
                {deletingId === contextMenu.commentId ? 'Deleting...' : 'Delete'}
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// ─── Enhanced 3-Dot Menu ────────────────────────────────────
function PostMenu({
  post,
  isOwnPost,
  isFollowing,
  onClose,
  onDelete,
  onSave,
  onShare,
  onRestrictComments,
  onFollowToggle,
}: {
  post: Post
  isOwnPost: boolean
  isFollowing: boolean
  onClose: () => void
  onDelete: (postId: string) => void
  onSave: (postId: string, isSaved: boolean) => void
  onShare: (post: Post) => void
  onRestrictComments: (postId: string, restriction: 'everyone' | 'followers' | 'off') => void
  onFollowToggle: (following: boolean) => void
}) {
  const [showCommentRestriction, setShowCommentRestriction] = useState(false)
  const [copied, setCopied] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [followLoading, setFollowLoading] = useState(false)

  const handleCopyLink = async () => {
    try {
      const link = `${window.location.origin}/p/${post.id}`
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => { setCopied(false); onClose() }, 1000)
    } catch {
      onClose()
    }
  }

  const handleReport = async () => {
    setReporting(true)
    try {
      await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post_id: post.id, reason: 'inappropriate' }),
      })
    } catch {}
    setReporting(false)
    onClose()
  }

  const handleFollowToggle = async () => {
    setFollowLoading(true)
    try {
      const { user } = useAuthStore.getState()
      if (!user) return
      // Optimistic update
      onFollowToggle(!isFollowing)
      const res = await fetch('/api/users/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ follower_id: user.id, following_id: post.user_id }),
      })
      const data = await res.json()
      // Use server response to correct optimistic update if needed
      if (res.ok && typeof data.following === 'boolean') {
        onFollowToggle(data.following)
      }
    } catch {
      // Revert on error
      onFollowToggle(isFollowing)
    }
    setFollowLoading(false)
    onClose()
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="bg-white rounded-t-2xl w-full max-w-lg"
        onClick={e => e.stopPropagation()}
      >
        {!showCommentRestriction ? (
          <>
            <div className="flex items-center justify-center py-3">
              <div className="w-10 h-1 bg-neutral-200 rounded-full" />
            </div>
            <div className="px-4 pb-2 space-y-0.5">
              {isOwnPost && (
                <>
                  <button
                    onClick={() => setShowCommentRestriction(true)}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-neutral-50 transition-colors text-left"
                  >
                    <svg className="w-5 h-5 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 20.25c2.49 0 4.5-2.01 4.5-4.5S14.49 11.25 12 11.25s-4.5 2.01-4.5 4.5 2.01 4.5 4.5 4.5zm0 0v-4.5m0 4.5H7.5m4.5 0h4.5M6 6.75h12M6 12h12M6 17.25h12" />
                    </svg>
                    <div>
                      <span className="text-sm font-medium">Who can comment on this post?</span>
                      <p className="text-xs text-neutral-400">
                        {post.comment_restriction === 'off' ? 'Comments off' :
                         post.comment_restriction === 'followers' ? 'Followers only' : 'Everyone'}
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => { onDelete(post.id); onClose() }}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-red-50 transition-colors text-left"
                  >
                    <svg className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                    </svg>
                    <span className="text-sm font-medium text-red-500">Delete post</span>
                  </button>
                </>
              )}
              {!isOwnPost && (
                <button
                  onClick={handleFollowToggle}
                  disabled={followLoading}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-neutral-50 transition-colors text-left disabled:opacity-50"
                >
                  {isFollowing ? (
                    <svg className="w-5 h-5 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
                    </svg>
                  )}
                  <span className="text-sm font-medium">
                    {followLoading
                      ? (isFollowing ? 'Unfollowing...' : 'Following...')
                      : (isFollowing ? 'Unfollow user' : 'Follow user')
                    }
                  </span>
                </button>
              )}
              <button
                onClick={() => { onSave(post.id, !!post.is_saved); onClose() }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-neutral-50 transition-colors text-left"
              >
                <svg className={`w-5 h-5 ${post.is_saved ? 'text-black' : 'text-neutral-600'}`} fill={post.is_saved ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 4C5 3.44772 5.44772 3 6 3H18C18.5523 3 19 3.44772 19 4V21L12 17L5 21V4Z" />
                </svg>
                <span className="text-sm font-medium">{post.is_saved ? 'Remove from saved' : 'Save post'}</span>
              </button>
              <button
                onClick={() => { onShare(post); onClose() }}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-neutral-50 transition-colors text-left"
              >
                <svg className="w-5 h-5 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 12V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V12" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 6L12 2L8 6" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 2V15" />
                </svg>
                <span className="text-sm font-medium">Share</span>
              </button>
              <button
                onClick={handleCopyLink}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-neutral-50 transition-colors text-left"
              >
                <svg className="w-5 h-5 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
                </svg>
                <span className="text-sm font-medium">{copied ? 'Link copied!' : 'Copy link'}</span>
              </button>
              {!isOwnPost && (
                <button
                  onClick={handleReport}
                  disabled={reporting}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-red-50 transition-colors text-left disabled:opacity-50"
                >
                  <svg className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 3v1.5M3 21v-6m0 0l2.77-.693a9 9 0 016.208.682l.108.054a9 9 0 006.086.71l3.114-.732a48.524 48.524 0 01-.005-10.499l-3.11.732a9 9 0 01-6.085-.711l-.108-.054a9 9 0 00-6.208-.682L3 4.5M3 15V4.5" />
                  </svg>
                  <span className="text-sm font-medium text-red-500">{reporting ? 'Reporting...' : 'Report'}</span>
                </button>
              )}
              <button
                onClick={onClose}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-neutral-50 transition-colors text-left"
              >
                <svg className="w-5 h-5 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
                <span className="text-sm font-medium text-neutral-500">Cancel</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-100">
              <button onClick={() => setShowCommentRestriction(false)} className="p-1 hover:bg-neutral-100 rounded-full">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                  <path d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <h3 className="font-semibold text-sm">Who can comment?</h3>
            </div>
            <div className="px-4 py-3 space-y-1">
              {([
                { value: 'everyone' as const, label: 'Everyone', desc: 'Anyone can comment' },
                { value: 'followers' as const, label: 'Followers only', desc: 'Only your followers can comment' },
                { value: 'off' as const, label: 'Comments off', desc: 'No one can comment' },
              ]).map(opt => (
                <button
                  key={opt.value}
                  onClick={() => { onRestrictComments(post.id, opt.value); onClose() }}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-colors text-left ${
                    post.comment_restriction === opt.value ? 'bg-neutral-100' : 'hover:bg-neutral-50'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    post.comment_restriction === opt.value ? 'border-black' : 'border-neutral-300'
                  }`}>
                    {post.comment_restriction === opt.value && (
                      <div className="w-2.5 h-2.5 rounded-full bg-black" />
                    )}
                  </div>
                  <div>
                    <span className="text-sm font-medium">{opt.label}</span>
                    <p className="text-xs text-neutral-400">{opt.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
        <div className="h-6" />
      </motion.div>
    </motion.div>
  )
}

// ─── Share Dialog (Facebook-style with caption) ──────────────
function ShareDialog({ post, onClose, onShare }: { post: Post; onClose: () => void; onShare: (caption: string) => void }) {
  const [caption, setCaption] = useState('')
  const [sharing, setSharing] = useState(false)

  const handleShare = async () => {
    setSharing(true)
    await onShare(caption)
    setSharing(false)
    onClose()
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="bg-white rounded-t-2xl w-full max-w-lg"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-neutral-100">
          <h3 className="font-semibold text-sm">Share Post</h3>
          <button onClick={onClose} className="p-1 hover:bg-neutral-100 rounded-full transition-colors">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="p-4">
          {/* Post preview */}
          <div className="flex gap-3 p-3 bg-neutral-50 rounded-xl mb-4">
            {post.media_url && (
              <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-neutral-200">
                {post.type === 'video' ? (
                  <video src={post.media_url} className="w-full h-full object-cover" />
                ) : (
                  <img src={post.media_url} alt="" className="w-full h-full object-cover" />
                )}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold">{post.user?.username}</p>
              <p className="text-xs text-neutral-500 truncate">{post.caption || 'Post'}</p>
            </div>
          </div>
          {/* Caption input */}
          <textarea
            value={caption}
            onChange={e => setCaption(e.target.value)}
            placeholder="Say something about this..."
            className="w-full px-3 py-2 rounded-lg border border-neutral-200 text-sm outline-none focus:border-black resize-none"
            rows={3}
          />
          <div className="flex gap-2 mt-3">
            <button
              onClick={handleShare}
              disabled={sharing}
              className="flex-1 py-2.5 bg-black text-white text-sm font-medium rounded-lg disabled:opacity-50 hover:bg-neutral-800 transition-colors"
            >
              {sharing ? 'Sharing...' : 'Share Now'}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

function StoriesBar({ isAuthenticated, onOpenStory }: { posts: Post[]; isAuthenticated: boolean; onOpenStory: (groups: StoryGroup[], index: number) => void }) {
  const { navigateTo } = useAppStore()
  const { user, setAuthView } = useAuthStore()
  const [storyGroups, setStoryGroups] = useState<StoryGroup[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isAuthenticated) { setLoading(false); return }
    fetchStories()
  }, [isAuthenticated])

  const fetchStories = async () => {
    try {
      const res = await fetch(`/api/stories?userId=${user?.id || ''}`)
      const data = await res.json()
      if (res.ok) setStoryGroups(data.storyGroups || [])
    } catch {} finally {
      setLoading(false)
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-100">
        <NexusLogo className="w-10 h-10 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium">Sign in to Nexus</p>
          <p className="text-xs text-neutral-400">See photos and videos from your friends</p>
        </div>
        <button
          onClick={() => setAuthView('login')}
          className="px-4 py-1.5 bg-black text-white text-xs font-medium rounded-lg hover:bg-neutral-800 transition-colors"
        >
          Sign in
        </button>
      </div>
    )
  }

  // Find own story group
  const ownStoryGroup = storyGroups.find(g => g.user.id === user?.id)
  const otherStoryGroups = storyGroups.filter(g => g.user.id !== user?.id)

  return (
    <div className="flex items-center gap-3 px-4 py-3 overflow-x-auto border-b border-neutral-100 scrollbar-hide">
      {/* Your Story */}
      <button
        onClick={() => {
          if (ownStoryGroup) {
            onOpenStory(storyGroups, storyGroups.findIndex(g => g.user.id === user?.id))
          } else {
            navigateTo('story-create')
          }
        }}
        className="flex-shrink-0 flex flex-col items-center gap-1"
      >
        <div className="relative w-14 h-14">
          <div className={`w-14 h-14 rounded-full overflow-hidden ${ownStoryGroup ? 'p-[2px] bg-gradient-to-br from-neutral-800 via-neutral-600 to-neutral-400' : ''}`}>
            <div className={`w-full h-full rounded-full overflow-hidden ${ownStoryGroup ? 'p-[2px] bg-white' : 'bg-neutral-100'}`}>
              {user?.profile_image ? (
                <img src={user.profile_image} alt="" className="w-full h-full object-cover rounded-full" />
              ) : (
                <div className="w-full h-full flex items-center justify-center rounded-full">
                  <span className="text-sm text-neutral-500">{user?.username?.[0]?.toUpperCase()}</span>
                </div>
              )}
            </div>
          </div>
          {!ownStoryGroup && (
            <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-black rounded-full border-2 border-white flex items-center justify-center">
              <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500">Your story</span>
      </button>

      {/* Story groups from other users */}
      {loading ? (
        Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex-shrink-0 flex flex-col items-center gap-1">
            <div className="w-14 h-14 rounded-full bg-neutral-100 animate-pulse" />
            <div className="w-10 h-2 bg-neutral-100 rounded animate-pulse" />
          </div>
        ))
      ) : otherStoryGroups.length === 0 ? (
        null
      ) : (
        otherStoryGroups.map((group) => (
          <button
            key={group.user.id}
            onClick={() => onOpenStory(storyGroups, storyGroups.findIndex(g => g.user.id === group.user.id))}
            className="flex-shrink-0 flex flex-col items-center gap-1"
          >
            <div className={`w-14 h-14 rounded-full p-[2px] ${group.has_unviewed ? 'bg-gradient-to-br from-neutral-800 via-neutral-600 to-neutral-400' : 'bg-neutral-200'}`}>
              <div className="w-full h-full rounded-full bg-white p-[2px] overflow-hidden">
                {group.user.profile_image ? (
                  <img src={group.user.profile_image} alt="" className="w-full h-full object-cover rounded-full" />
                ) : (
                  <div className="w-full h-full bg-neutral-200 rounded-full flex items-center justify-center">
                    <span className="text-xs text-neutral-500">{group.user.username?.[0]?.toUpperCase()}</span>
                  </div>
                )}
              </div>
            </div>
            <span className="text-[10px] text-neutral-500 max-w-[60px] truncate">{group.user.username}</span>
          </button>
        ))
      )}
    </div>
  )
}

function EmptyFeed({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { navigateTo } = useAppStore()

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-20 px-6 text-center"
    >
      <div className="w-20 h-20 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
        <svg className="w-10 h-10 text-neutral-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
          <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
        </svg>
      </div>
      <h3 className="font-semibold text-lg mb-1">No posts yet</h3>
      <p className="text-sm text-neutral-400">Be the first to share something!</p>
      {isAuthenticated && (
        <button
          onClick={() => navigateTo('upload')}
          className="mt-4 px-6 py-2 bg-black text-white text-sm font-medium rounded-xl hover:bg-neutral-800 transition-colors"
        >
          Create your first post
        </button>
      )}
    </motion.div>
  )
}

// ─── Music Bar Component (Facebook/Instagram Style) ──────────
function MusicBar({
  musicTitle,
  musicArtist,
  musicVideoId,
}: {
  musicTitle?: string | null
  musicArtist?: string | null
  musicVideoId?: string | null
}) {
  const [isVisible, setIsVisible] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const displayTitle = truncateTitle(musicTitle || 'Music')
  const displayArtist = musicArtist || ''
  const fullText = displayArtist ? `${displayTitle} — ${displayArtist}` : displayTitle

  // IntersectionObserver for auto-play when visible
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting)
      },
      { threshold: 0.6 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Auto-play/pause based on visibility
  useEffect(() => {
    if (!musicVideoId) return
    if (isVisible && !isPlaying) {
      setIsPlaying(true)
    } else if (!isVisible && isPlaying) {
      setIsPlaying(false)
    }
  }, [isVisible, musicVideoId, isPlaying])

  // Toggle play/pause
  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsPlaying(prev => !prev)
  }

  const thumbnailUrl = musicVideoId
    ? `https://img.youtube.com/vi/${musicVideoId}/default.jpg`
    : null

  return (
    <div ref={containerRef} className="mx-4 mt-2">
      <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-neutral-100/80 relative overflow-hidden">
        {/* YouTube thumbnail as subtle background */}
        {thumbnailUrl && (
          <div className="absolute inset-0 opacity-[0.07] pointer-events-none">
            <img src={thumbnailUrl} alt="" className="w-full h-full object-cover" />
          </div>
        )}

        {/* Album art / thumbnail */}
        {thumbnailUrl ? (
          <div className="w-9 h-9 rounded-lg overflow-hidden flex-shrink-0 shadow-sm relative">
            <img src={thumbnailUrl} alt={displayTitle} className="w-full h-full object-cover" />
            {/* Spinning disc overlay when playing */}
            {isPlaying && (
              <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                <div className="w-3 h-3 rounded-full border border-white/60 bg-white/30" />
              </div>
            )}
          </div>
        ) : (
          <div className="w-9 h-9 rounded-lg bg-neutral-200 flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
            </svg>
          </div>
        )}

        {/* Equalizer bars */}
        <div className="flex gap-[2px] items-end flex-shrink-0 h-4">
          {[1, 2, 3, 4].map(i => (
            <motion.div
              key={i}
              animate={isPlaying
                ? { height: [3, 10 + Math.random() * 6, 4, 12 + Math.random() * 4, 3] }
                : { height: 3 }
              }
              transition={isPlaying
                ? { duration: 0.8 + Math.random() * 0.4, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }
                : { duration: 0.3 }
              }
              className="w-[2.5px] bg-neutral-500 rounded-full"
              style={{ height: 3 }}
            />
          ))}
        </div>

        {/* Scrolling marquee text */}
        <div className="flex-1 min-w-0 overflow-hidden relative">
          <div className={`flex ${isPlaying ? 'animate-marquee' : ''}`}>
            <span className="text-xs text-neutral-700 font-medium whitespace-nowrap flex-shrink-0">
              ♪ {fullText}
            </span>
            {isPlaying && (
              <span className="text-xs text-neutral-700 font-medium whitespace-nowrap flex-shrink-0 ml-8">
                ♪ {fullText}
              </span>
            )}
          </div>
        </div>

        {/* Play/Pause button */}
        <button
          onClick={togglePlay}
          className="w-7 h-7 rounded-full bg-neutral-200 hover:bg-neutral-300 flex items-center justify-center flex-shrink-0 transition-colors relative z-10"
        >
          {isPlaying ? (
            <svg className="w-3.5 h-3.5 text-neutral-700" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg className="w-3.5 h-3.5 text-neutral-700 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
          )}
        </button>

        {/* Hidden YouTube iframe for audio playback */}
        {musicVideoId && isPlaying && (
          <iframe
            key={`${musicVideoId}-${isPlaying ? 'play' : 'pause'}`}
            src={`https://www.youtube.com/embed/${musicVideoId}?autoplay=1&mute=0&controls=0&loop=1&playlist=${musicVideoId}&enablejsapi=1&start=0&end=30`}
            className="absolute w-0 h-0 opacity-0 pointer-events-none"
            allow="autoplay"
            title="Music player"
          />
        )}
      </div>
    </div>
  )
}

function PostCard({
  post,
  onLike,
  onComment,
  onSave,
  onShare,
  onUserClick,
  onMenuOpen,
  isOwnPost,
}: {
  post: Post
  onLike: (id: string, isLiked: boolean) => void
  onComment: (id: string) => void
  onSave: (id: string, isSaved: boolean) => void
  onShare: (post: Post) => void
  onUserClick: (userId: string) => void
  onMenuOpen: (post: Post) => void
  isOwnPost: boolean
}) {
  const [isMuted, setIsMuted] = useState(true)
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [showControls, setShowControls] = useState(true)
  const [showHeart, setShowHeart] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const lastTapRef = useRef<number>(0)
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const progressRef = useRef<HTMLDivElement>(null)

  // Format time helper
  const formatVideoTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsMuted(!isMuted)
    if (videoRef.current) {
      videoRef.current.muted = !isMuted
    }
  }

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

  const handleVideoTap = useCallback(() => {
    const now = Date.now()
    const timeSinceLastTap = now - lastTapRef.current
    
    if (timeSinceLastTap < 300) {
      // Double tap - like the post
      if (!post.is_liked) {
        onLike(post.id, false)
      }
      // Show heart animation
      setShowHeart(true)
      setTimeout(() => setShowHeart(false), 800)
      lastTapRef.current = 0
    } else {
      // Single tap - toggle controls visibility
      lastTapRef.current = now
      setShowControls(prev => !prev)
      // Auto-hide controls after 3 seconds if video is playing
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
      if (isPlaying) {
        controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 3000)
      }
    }
  }, [post.id, post.is_liked, onLike, isPlaying])

  const handleDoubleTapImage = useCallback(() => {
    if (!post.is_liked) {
      onLike(post.id, false)
    }
    setShowHeart(true)
    setTimeout(() => setShowHeart(false), 800)
  }, [post.id, post.is_liked, onLike])

  const handleProgressClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation()
    const video = videoRef.current
    const bar = progressRef.current
    if (!video || !bar) return
    const rect = bar.getBoundingClientRect()
    const pos = (e.clientX - rect.left) / rect.width
    video.currentTime = pos * video.duration
  }, [])

  // Video time update handler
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
    setIsPlaying(false)
    setShowControls(true)
  }, [])

  // Clean up timeout on unmount
  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    }
  }, [])

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="pb-2"
    >
      {/* Post Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => onUserClick(post.user_id)}>
          <div className="w-9 h-9 rounded-full bg-neutral-100 overflow-hidden">
            {post.user?.profile_image ? (
              <img src={post.user.profile_image} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-xs text-neutral-500">{post.user?.username?.[0]?.toUpperCase()}</span>
              </div>
            )}
          </div>
          <div>
            <span className="text-sm font-semibold">{post.user?.username}</span>
            {post.location && <span className="text-xs text-neutral-400 ml-2">{post.location}</span>}
            <span className="text-xs text-neutral-400 ml-2">{formatTimeAgo(post.created_at)}</span>
          </div>
        </div>
        <button onClick={() => onMenuOpen(post)} className="p-1 hover:bg-neutral-100 rounded-full transition-colors">
          <MoreIcon className="w-5 h-5 text-neutral-500" />
        </button>
      </div>

      {/* Post Media */}
      {post.type === 'image' && post.media_url && (
        <div className="w-full bg-neutral-100 relative" onDoubleClick={handleDoubleTapImage}>
          <img
            src={post.media_url}
            alt={post.caption || 'Post image'}
            className="w-full object-contain max-h-[500px]"
            loading="lazy"
          />
          {/* Double-tap Heart Animation */}
          <AnimatePresence>
            {showHeart && (
              <motion.div
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.2 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.2, 1] }}
                  transition={{ duration: 0.4, times: [0, 0.6, 1] }}
                >
                  <svg className="w-20 h-20 drop-shadow-lg" viewBox="0 0 24 24" fill="white" stroke="white" strokeWidth={0.5}>
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      {post.type === 'video' && post.media_url && (
        <div className="w-full bg-black relative select-none" onClick={handleVideoTap}>
          <video
            ref={videoRef}
            src={post.media_url}
            playsInline
            preload="metadata"
            muted={isMuted}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={handleVideoEnd}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            className="w-full max-h-[500px]"
          />
          
          {/* Play/Pause overlay button */}
          <AnimatePresence>
            {showControls && !isPlaying && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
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
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.2, 1] }}
                  transition={{ duration: 0.4, times: [0, 0.6, 1] }}
                >
                  <svg className="w-20 h-20 drop-shadow-lg" viewBox="0 0 24 24" fill="white" stroke="white" strokeWidth={0.5}>
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Custom Native Video Controls */}
          <AnimatePresence>
            {showControls && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent pt-8 pb-2 px-3"
                onClick={e => e.stopPropagation()}
              >
                {/* Progress Bar */}
                <div
                  ref={progressRef}
                  className="w-full h-1 bg-white/30 rounded-full cursor-pointer mb-2 group"
                  onClick={handleProgressClick}
                >
                  <div
                    className="h-full bg-white rounded-full relative transition-none"
                    style={{ width: `${progress}%` }}
                  >
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-md" />
                  </div>
                </div>
                
                {/* Controls Row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {/* Play/Pause */}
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
                    {/* Time */}
                    <span className="text-white text-xs font-medium tabular-nums">
                      {formatVideoTime(currentTime)} / {formatVideoTime(duration)}
                    </span>
                  </div>
                  {/* Mute/Unmute */}
                  <button onClick={toggleMute} className="p-1 hover:scale-110 transition-transform">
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
        </div>
      )}
      {post.type === 'text' && post.caption && (
        <div className="w-full px-4 py-8 bg-neutral-50">
          <p className="text-lg font-medium text-center leading-relaxed whitespace-pre-wrap">
            {post.caption.split(/(#\w+)/g).map((part, i) =>
              part.startsWith('#') ? (
                <span key={i} className="text-neutral-500 font-semibold cursor-pointer hover:text-black transition-colors">{part}</span>
              ) : part
            )}
          </p>
        </div>
      )}

      {/* Post Actions */}
      <div className="flex items-center justify-between px-4 py-2">
        <div className="flex items-center gap-4">
          <motion.button
            whileTap={{ scale: 0.7 }}
            onClick={() => onLike(post.id, !!post.is_liked)}
            className="p-1 hover:opacity-60 transition-opacity"
          >
            <HeartIcon filled={!!post.is_liked} className={`w-6 h-6 ${post.is_liked ? 'text-red-500' : ''}`} />
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.8 }}
            onClick={() => onComment(post.id)}
            className="p-1 hover:opacity-60 transition-opacity"
          >
            <CommentIcon className="w-6 h-6" />
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.8 }}
            onClick={() => onShare(post)}
            className="p-1 hover:opacity-60 transition-opacity"
          >
            <ShareIcon className="w-6 h-6" />
          </motion.button>
        </div>
        <motion.button
          whileTap={{ scale: 0.8 }}
          onClick={() => onSave(post.id, !!post.is_saved)}
          className="p-1 hover:opacity-60 transition-opacity"
        >
          <BookmarkIcon filled={!!post.is_saved} className="w-6 h-6" />
        </motion.button>
      </div>

      {/* Likes Count */}
      <div className="px-4">
        <span className="text-sm font-semibold">{formatCount(post.likes_count)} likes</span>
      </div>

      {/* Caption (skip for text-only posts already rendered above) */}
      {post.caption && post.type !== 'text' && (
        <div className="px-4 mt-1">
          <span
            className="text-sm font-semibold mr-1.5 cursor-pointer hover:underline"
            onClick={() => onUserClick(post.user_id)}
          >
            {post.user?.username}
          </span>
          <span className="text-sm text-neutral-800">
            {post.caption.split(/(#\w+)/g).map((part, i) =>
              part.startsWith('#') ? (
                <span key={i} className="text-neutral-500 font-medium cursor-pointer hover:text-black transition-colors">{part}</span>
              ) : part
            )}
          </span>
        </div>
      )}

      {/* View Comments */}
      {post.comments_count > 0 && (
        <button
          onClick={() => onComment(post.id)}
          className="px-4 mt-1 text-sm text-neutral-400 hover:text-neutral-600 transition-colors"
        >
          View all {post.comments_count} comment{post.comments_count !== 1 ? 's' : ''}
        </button>
      )}

      {/* Music Info Bar - Facebook/Instagram Style */}
      {(post.music_title || post.music_artist || post.music_video_id) && (
        <MusicBar
          musicTitle={post.music_title}
          musicArtist={post.music_artist}
          musicVideoId={post.music_video_id}
        />
      )}
    </motion.article>
  )
}

export function HomeFeed() {
  const { user, isAuthenticated, setAuthView } = useAuthStore()
  const { navigateTo } = useAppStore()
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [commentPostId, setCommentPostId] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [storyGroups, setStoryGroups] = useState<StoryGroup[]>([])
  const [viewingStoryIndex, setViewingStoryIndex] = useState<number | null>(null)
  const [menuPost, setMenuPost] = useState<Post | null>(null)
  const [menuIsFollowing, setMenuIsFollowing] = useState(false)
  const [sharePost, setSharePost] = useState<Post | null>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const loadMoreRef = useRef<HTMLDivElement | null>(null)
  const touchStartY = useRef<number | null>(null)
  const likingPostRef = useRef<Set<string>>(new Set())
  const [pullDistance, setPullDistance] = useState(0)

  const handleOpenStory = useCallback((groups: StoryGroup[], index: number) => {
    setStoryGroups(groups)
    setViewingStoryIndex(index)
  }, [])

  const fetchPosts = useCallback(async (pageNum: number, append = false) => {
    if (append) setLoadingMore(true)
    else if (pageNum === 0) setLoading(true)

    try {
      const userId = user?.id || ''
      const res = await fetch(`/api/posts?page=${pageNum}&limit=10&userId=${userId}`)
      const data = await res.json()
      if (res.ok) {
        const newPosts = data.posts || []
        if (append) {
          setPosts(prev => {
            const existingIds = new Set(prev.map(p => p.id))
            const uniqueNew = newPosts.filter((p: Post) => !existingIds.has(p.id))
            return [...prev, ...uniqueNew]
          })
        } else {
          setPosts(newPosts)
        }
        setHasMore(newPosts.length === 10)
      }
    } catch (err) {
      console.error('Fetch posts error:', err)
    } finally {
      setLoading(false)
      setLoadingMore(false)
      setIsRefreshing(false)
      setPullDistance(0)
    }
  }, [user?.id])

  useEffect(() => {
    fetchPosts(0)
  }, [fetchPosts])

  // Realtime subscription
  useEffect(() => {
    if (!isSupabaseConfigured) return
    const channel = supabase
      .channel('posts-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, () => {
        fetchPosts(0)
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'posts' }, () => {
        fetchPosts(0)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchPosts])

  // Infinite scroll
  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect()

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading && !loadingMore) {
          const nextPage = page + 1
          setPage(nextPage)
          fetchPosts(nextPage, true)
        }
      },
      { threshold: 0.5 }
    )

    if (loadMoreRef.current) {
      observerRef.current.observe(loadMoreRef.current)
    }

    return () => observerRef.current?.disconnect()
  }, [hasMore, loading, loadingMore, page, fetchPosts])

  // Pull to refresh handlers
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const scrollTop = (e.currentTarget as HTMLElement).scrollTop
    if (scrollTop <= 0) {
      touchStartY.current = e.touches[0].clientY
    } else {
      touchStartY.current = null
    }
  }, [])

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (touchStartY.current === null) return
    const delta = e.touches[0].clientY - touchStartY.current
    if (delta > 0) {
      setPullDistance(Math.min(delta * 0.5, 80))
    }
  }, [])

  const handleTouchEnd = useCallback(() => {
    if (pullDistance > 50 && !isRefreshing) {
      setIsRefreshing(true)
      fetchPosts(0)
    } else {
      setPullDistance(0)
    }
    touchStartY.current = null
  }, [pullDistance, isRefreshing, fetchPosts])

  const handleLike = async (postId: string, isLiked: boolean) => {
    if (!isAuthenticated) {
      setAuthView('login')
      return
    }
    // Prevent duplicate like requests
    if (likingPostRef.current.has(postId)) return
    likingPostRef.current.add(postId)

    // Optimistic update
    setPosts(prev => prev.map(p =>
      p.id === postId
        ? { ...p, is_liked: !isLiked, likes_count: isLiked ? p.likes_count - 1 : p.likes_count + 1 }
        : p
    ))
    try {
      await fetch('/api/likes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user!.id, post_id: postId }),
      })
    } catch (err) {
      // Revert on error
      setPosts(prev => prev.map(p =>
        p.id === postId
          ? { ...p, is_liked: isLiked, likes_count: isLiked ? p.likes_count + 1 : p.likes_count - 1 }
          : p
      ))
    } finally {
      // Small delay before allowing another like on this post
      setTimeout(() => {
        likingPostRef.current.delete(postId)
      }, 1000)
    }
  }

  const handleSave = async (postId: string, isSaved: boolean) => {
    if (!isAuthenticated) {
      setAuthView('login')
      return
    }
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, is_saved: !isSaved } : p))
    try {
      await fetch('/api/likes/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user!.id, post_id: postId }),
      })
    } catch (err) {
      setPosts(prev => prev.map(p => p.id === postId ? { ...p, is_saved: isSaved } : p))
    }
  }

  const handleShare = async (post: Post) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${post.user?.username}'s post on Nexus`,
          text: post.caption || 'Check out this post on Nexus!',
          url: window.location.href,
        })
      } catch (err) {
        // User cancelled or share failed
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href)
      } catch (err) {
        // Clipboard write failed
      }
    }
  }

  const handleDeletePost = async (postId: string) => {
    if (!user) return
    setPosts(prev => prev.filter(p => p.id !== postId))
    try {
      await fetch('/api/posts', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, userId: user.id }),
      })
    } catch (err) {
      fetchPosts(0) // refresh on error
    }
  }

  const handleRestrictComments = async (postId: string, restriction: 'everyone' | 'followers' | 'off') => {
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, comment_restriction: restriction } : p))
    // In production, this would call an API to save the restriction
  }

  const handleShareWithCaption = async (caption: string) => {
    if (!sharePost || !user) return
    try {
      await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user.id,
          caption: caption ? `${caption}\n\nRepost from @${sharePost.user?.username}: ${sharePost.caption || ''}` : `Repost from @${sharePost.user?.username}`,
          type: 'text',
        }),
      })
      fetchPosts(0)
    } catch (err) {
      console.error('Share with caption error:', err)
    }
  }

  const handleUserClick = (userId: string) => {
    navigateTo('user-profile', { userId })
  }

  const handleMenuOpen = async (post: Post) => {
    setMenuPost(post)
    // Fetch follow status for the post author
    if (user && post.user_id !== user.id) {
      try {
        const res = await fetch(`/api/users?userId=${post.user_id}&currentUserId=${user.id}`)
        const data = await res.json()
        if (res.ok && data.profile) {
          setMenuIsFollowing(!!data.profile.is_following)
        } else {
          setMenuIsFollowing(false)
        }
      } catch {
        setMenuIsFollowing(false)
      }
    } else {
      setMenuIsFollowing(false)
    }
  }

  return (
    <div className="pb-4">
      {/* Stories / Quick Actions Bar */}
      <StoriesBar posts={posts} isAuthenticated={isAuthenticated} onOpenStory={handleOpenStory} />

      {/* Pull to refresh indicator */}
      <AnimatePresence>
        {(isRefreshing || pullDistance > 0) && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: isRefreshing ? 40 : pullDistance, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="flex items-center justify-center overflow-hidden"
          >
            <motion.div
              animate={isRefreshing ? { rotate: 360 } : { rotate: pullDistance * 2 }}
              transition={isRefreshing ? { duration: 0.8, repeat: Infinity, ease: 'linear' } : {}}
              className="w-5 h-5 border-2 border-neutral-200 border-t-black rounded-full"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Posts Feed */}
      {loading && posts.length === 0 ? (
        <div>
          {[1, 2, 3].map(i => <PostSkeleton key={i} />)}
        </div>
      ) : posts.length === 0 ? (
        <EmptyFeed isAuthenticated={isAuthenticated} />
      ) : (
        <div
          className="divide-y divide-neutral-100"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <AnimatePresence initial={false}>
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onLike={handleLike}
                onComment={setCommentPostId}
                onSave={handleSave}
                onShare={() => setSharePost(post)}
                onUserClick={handleUserClick}
                onMenuOpen={handleMenuOpen}
                isOwnPost={post.user_id === user?.id}
              />
            ))}
          </AnimatePresence>

          {/* Load More Trigger */}
          <div ref={loadMoreRef} className="py-4 text-center">
            {loadingMore && (
              <div className="flex justify-center">
                <div className="w-6 h-6 border-2 border-neutral-200 border-t-black rounded-full animate-spin" />
              </div>
            )}
            {!hasMore && posts.length > 0 && (
              <p className="text-xs text-neutral-400 py-2">You&apos;re all caught up</p>
            )}
          </div>
        </div>
      )}

      {/* Comments Dialog */}
      <AnimatePresence>
        {commentPostId && (
          <CommentsDialog postId={commentPostId} onClose={() => setCommentPostId(null)} />
        )}
      </AnimatePresence>

      {/* 3-Dot Menu */}
      <AnimatePresence>
        {menuPost && (
          <PostMenu
            post={menuPost}
            isOwnPost={menuPost.user_id === user?.id}
            isFollowing={menuIsFollowing}
            onClose={() => setMenuPost(null)}
            onDelete={handleDeletePost}
            onSave={handleSave}
            onShare={(post) => { setSharePost(post) }}
            onRestrictComments={handleRestrictComments}
            onFollowToggle={setMenuIsFollowing}
          />
        )}
      </AnimatePresence>

      {/* Share Dialog */}
      <AnimatePresence>
        {sharePost && (
          <ShareDialog
            post={sharePost}
            onClose={() => setSharePost(null)}
            onShare={handleShareWithCaption}
          />
        )}
      </AnimatePresence>

      {/* Story Viewer */}
      <AnimatePresence>
        {viewingStoryIndex !== null && storyGroups.length > 0 && (
          <StoryViewer
            storyGroups={storyGroups}
            initialGroupIndex={viewingStoryIndex}
            onClose={() => { setViewingStoryIndex(null); setStoryGroups([]) }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
