'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { HeartIcon, CommentIcon, ShareIcon, BookmarkIcon, MoreIcon, NexusLogo } from './nexus-icons'
import { supabase } from '@/lib/supabase'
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
  user?: {
    id: string
    username: string
    profile_image: string | null
  }
  is_liked?: boolean
  is_saved?: boolean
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
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchComments()
  }, [postId])

  const fetchComments = async () => {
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
  }

  const handleSubmit = async () => {
    if (!newComment.trim() || !user || submitting) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post_id: postId, user_id: user.id, comment_text: newComment.trim() }),
      })
      const data = await res.json()
      if (res.ok) {
        setComments(prev => [...prev, data.comment])
        setNewComment('')
      }
    } catch (err) {
      console.error('Submit comment error:', err)
    } finally {
      setSubmitting(false)
    }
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
        <div className="flex items-center justify-between p-4 border-b border-neutral-100">
          <h3 className="font-semibold text-sm">Comments</h3>
          <button onClick={onClose} className="p-1 hover:bg-neutral-100 rounded-full transition-colors">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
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
              <motion.div
                key={comment.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-3"
              >
                <div className="w-8 h-8 rounded-full bg-neutral-100 overflow-hidden flex-shrink-0">
                  {comment.user?.profile_image ? (
                    <img src={comment.user.profile_image} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-[10px] text-neutral-500">{comment.user?.username?.[0]?.toUpperCase()}</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-semibold">{comment.user?.username}</span>
                  <p className="text-sm text-neutral-700 mt-0.5 break-words">{comment.comment_text}</p>
                  <span className="text-[10px] text-neutral-400">{formatTimeAgo(comment.created_at)}</span>
                </div>
              </motion.div>
            ))
          )}
        </div>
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
              placeholder="Add a comment..."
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

  return (
    <div className="flex items-center gap-3 px-4 py-3 overflow-x-auto border-b border-neutral-100 scrollbar-hide">
      {/* Your Story - Add */}
      <button
        onClick={() => navigateTo('story-create')}
        className="flex-shrink-0 flex flex-col items-center gap-1"
      >
        <div className="relative w-14 h-14">
          <div className="w-14 h-14 rounded-full bg-neutral-100 overflow-hidden">
            {user?.profile_image ? (
              <img src={user.profile_image} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-sm text-neutral-500">{user?.username?.[0]?.toUpperCase()}</span>
              </div>
            )}
          </div>
          <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 bg-black rounded-full border-2 border-white flex items-center justify-center">
            <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </div>
        </div>
        <span className="text-[10px] text-neutral-500">Your story</span>
      </button>

      {/* Story groups from other users */}
      {loading ? (
        // Skeleton
        Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex-shrink-0 flex flex-col items-center gap-1">
            <div className="w-14 h-14 rounded-full bg-neutral-100 animate-pulse" />
            <div className="w-10 h-2 bg-neutral-100 rounded animate-pulse" />
          </div>
        ))
      ) : storyGroups.filter(g => g.user.id !== user?.id).length === 0 ? (
        // No stories yet - show placeholder avatars
        Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex-shrink-0 flex flex-col items-center gap-1 opacity-30">
            <div className="w-14 h-14 rounded-full bg-neutral-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-neutral-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
                <rect x="2" y="2" width="20" height="20" rx="4" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
            <span className="text-[10px] text-neutral-300">---</span>
          </div>
        ))
      ) : (
        storyGroups
          .filter(g => g.user.id !== user?.id)
          .map((group, idx) => (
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
              {/* Show music note if any story has music */}
              {group.stories.some(s => s.music_title) && (
                <span className="text-[8px] text-neutral-400">♪</span>
              )}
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

function PostCard({
  post,
  onLike,
  onComment,
  onSave,
  onShare,
  onUserClick,
}: {
  post: Post
  onLike: (id: string, isLiked: boolean) => void
  onComment: (id: string) => void
  onSave: (id: string, isSaved: boolean) => void
  onShare: (post: Post) => void
  onUserClick: (userId: string) => void
}) {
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
            <span className="text-xs text-neutral-400 ml-2">{formatTimeAgo(post.created_at)}</span>
          </div>
        </div>
        <button className="p-1 hover:bg-neutral-100 rounded-full transition-colors">
          <MoreIcon className="w-5 h-5 text-neutral-500" />
        </button>
      </div>

      {/* Post Media */}
      {post.type === 'image' && post.media_url && (
        <div className="w-full bg-neutral-100">
          <img
            src={post.media_url}
            alt={post.caption || 'Post image'}
            className="w-full object-contain max-h-[500px]"
            loading="lazy"
          />
        </div>
      )}
      {post.type === 'video' && post.media_url && (
        <div className="w-full bg-black">
          <video
            src={post.media_url}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-[500px]"
          />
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
  const observerRef = useRef<IntersectionObserver | null>(null)
  const loadMoreRef = useRef<HTMLDivElement | null>(null)
  const touchStartY = useRef<number | null>(null)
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

  const handleUserClick = (userId: string) => {
    navigateTo('user-profile', { userId })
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
                onShare={handleShare}
                onUserClick={handleUserClick}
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
