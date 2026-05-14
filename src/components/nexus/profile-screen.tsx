'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { BackIcon, GridIcon, SettingsIcon, HeartIcon, BookmarkIcon } from './nexus-icons'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'

interface ProfileData {
  id: string
  username: string
  email: string
  profile_image: string | null
  bio: string | null
  followers_count: number
  following_count: number
  is_following?: boolean
  posts_count?: number
}

function formatCount(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return n.toString()
}

function ProfileSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="px-5 py-5">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-full bg-neutral-200" />
          <div className="flex-1 flex justify-around">
            {[1, 2, 3].map(i => (
              <div key={i} className="text-center">
                <div className="h-5 w-8 bg-neutral-200 rounded mx-auto" />
                <div className="h-3 w-10 bg-neutral-200 rounded mx-auto mt-1.5" />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-4 w-24 bg-neutral-200 rounded" />
          <div className="h-3 w-40 bg-neutral-200 rounded" />
        </div>
        <div className="flex gap-2 mt-4">
          <div className="flex-1 h-9 bg-neutral-200 rounded-lg" />
          <div className="w-9 h-9 bg-neutral-200 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-0.5">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="aspect-square bg-neutral-200" />
        ))}
      </div>
    </div>
  )
}

export function ProfileScreen() {
  const { user, isAuthenticated, setAuthView } = useAuthStore()
  const { navigateTo, selectedUserId } = useAppStore()
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [posts, setPosts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [followLoading, setFollowLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'posts' | 'saved'>('posts')
  const [editing, setEditing] = useState(false)
  const [editUsername, setEditUsername] = useState('')
  const [editBio, setEditBio] = useState('')
  const [editImage, setEditImage] = useState<File | null>(null)

  const isOwnProfile = !selectedUserId || selectedUserId === user?.id
  const profileId = selectedUserId || user?.id

  useEffect(() => {
    if (!isAuthenticated && !selectedUserId) {
      setAuthView('login')
      return
    }
    if (profileId) fetchProfile()
  }, [profileId, isAuthenticated])

  useEffect(() => {
    if (profileId && activeTab === 'posts') fetchPosts()
  }, [profileId, activeTab])

  // Real-time subscription for follower/following count changes
  useEffect(() => {
    if (!isSupabaseConfigured || !profileId) return

    const channel = supabase
      .channel('profile-realtime')
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${profileId}` },
        (payload: any) => {
          if (payload.new) {
            setProfile(prev => prev ? {
              ...prev,
              followers_count: payload.new.followers_count ?? prev.followers_count,
              following_count: payload.new.following_count ?? prev.following_count,
            } : prev)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [profileId])

  // Refetch profile when navigating to a different user profile
  const refreshProfile = useCallback(() => {
    if (profileId) fetchProfile()
  }, [profileId])

  const fetchProfile = async () => {
    try {
      const currentUserId = user?.id || ''
      const res = await fetch(`/api/users?userId=${profileId}&currentUserId=${currentUserId}`)
      const data = await res.json()
      if (res.ok) {
        setProfile(data.profile)
        setEditUsername(data.profile.username || '')
        setEditBio(data.profile.bio || '')
      }
    } catch (err) {
      console.error('Fetch profile error:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchPosts = async () => {
    try {
      const currentUserId = user?.id || ''
      const res = await fetch(`/api/users/posts?userId=${profileId}&currentUserId=${currentUserId}`)
      const data = await res.json()
      if (res.ok) setPosts(data.posts || [])
    } catch (err) {
      console.error('Fetch user posts error:', err)
    }
  }

  const handleFollow = async () => {
    if (!isAuthenticated) { setAuthView('login'); return }
    if (!profile || followLoading) return
    setFollowLoading(true)

    const wasFollowing = profile.is_following
    setProfile(prev => prev ? {
      ...prev,
      is_following: !wasFollowing,
      followers_count: wasFollowing ? prev.followers_count - 1 : prev.followers_count + 1,
    } : prev)

    try {
      await fetch('/api/users/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          follower_id: user!.id,
          following_id: profile.id,
        }),
      })
    } catch (err) {
      setProfile(prev => prev ? {
        ...prev,
        is_following: wasFollowing,
        followers_count: wasFollowing ? prev.followers_count + 1 : prev.followers_count - 1,
      } : prev)
    }
    setFollowLoading(false)
  }

  const handleSaveProfile = async () => {
    if (!user) return
    try {
      let profileImageUrl = profile?.profile_image

      if (editImage) {
        const formData = new FormData()
        formData.append('file', editImage)
        formData.append('userId', user.id)
        formData.append('bucket', 'avatars')
        const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData })
        const uploadData = await uploadRes.json()
        if (uploadRes.ok) profileImageUrl = uploadData.url
      }

      const res = await fetch('/api/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          username: editUsername,
          bio: editBio,
          profile_image: profileImageUrl,
        }),
      })
      const data = await res.json()
      if (res.ok) {
        setProfile(data.profile)
        setEditing(false)
        useAuthStore.getState().setUser(data.profile)
      }
    } catch (err) {
      console.error('Save profile error:', err)
    }
  }

  if (loading) {
    return <ProfileSkeleton />
  }

  if (!profile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-neutral-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
            <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </div>
        <h3 className="font-semibold text-base">User not found</h3>
        <button onClick={() => navigateTo('home')} className="mt-4 px-6 py-2.5 bg-foreground text-background text-sm font-medium rounded-xl">
          Go home
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-[calc(100vh-8rem)]">
      {/* Header for other profiles */}
      {!isOwnProfile && (
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
          <button onClick={() => navigateTo('home')} className="p-1 hover:bg-accent rounded-full transition-colors">
            <BackIcon className="w-5 h-5" />
          </button>
          <h2 className="font-bold text-base">{profile.username}</h2>
        </div>
      )}

      {/* Profile Info */}
      <div className="px-5 py-5">
        {/* Avatar + Stats Row - properly aligned */}
        <div className="flex items-start gap-5">
          {/* Profile Picture */}
          <div className="relative flex-shrink-0">
            <div className="w-[86px] h-[86px] rounded-full bg-muted overflow-hidden ring-1 ring-border">
              {profile.profile_image ? (
                <img src={profile.profile_image} alt={profile.username} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-muted">
                  <span className="text-2xl font-medium text-muted-foreground">{profile.username?.[0]?.toUpperCase()}</span>
                </div>
              )}
            </div>
            {editing && (
              <label className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full cursor-pointer transition-colors hover:bg-black/50">
                <svg className="w-7 h-7 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                <input type="file" accept="image/*" onChange={e => setEditImage(e.target.files?.[0] || null)} className="hidden" />
              </label>
            )}
          </div>

          {/* Stats - vertically centered with avatar */}
          <div className="flex-1 flex justify-around items-center pt-2">
            <button className="text-center group">
              <div className="text-lg font-bold leading-tight">{formatCount(profile.posts_count || 0)}</div>
              <div className="text-[13px] text-muted-foreground mt-0.5">Posts</div>
            </button>
            <button className="text-center group">
              <div className="text-lg font-bold leading-tight">{formatCount(profile.followers_count)}</div>
              <div className="text-[13px] text-muted-foreground mt-0.5">Followers</div>
            </button>
            <button className="text-center group">
              <div className="text-lg font-bold leading-tight">{formatCount(profile.following_count)}</div>
              <div className="text-[13px] text-muted-foreground mt-0.5">Following</div>
            </button>
          </div>
        </div>

        {/* Username & Bio */}
        {!editing ? (
          <div className="mt-4">
            <h3 className="font-bold text-[15px]">{profile.username}</h3>
            {profile.bio && <p className="text-[14px] text-muted-foreground mt-1 leading-relaxed whitespace-pre-wrap">{profile.bio}</p>}
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            <input
              value={editUsername}
              onChange={e => setEditUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm outline-none focus:border-foreground transition-colors bg-background"
              placeholder="Username"
            />
            <textarea
              value={editBio}
              onChange={e => setEditBio(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm outline-none focus:border-foreground transition-colors resize-none bg-background"
              rows={2}
              placeholder="Bio"
            />
            <div className="flex gap-2">
              <button onClick={handleSaveProfile} className="flex-1 py-2.5 bg-foreground text-background text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity">
                Save
              </button>
              <button onClick={() => setEditing(false)} className="flex-1 py-2.5 bg-secondary text-secondary-foreground text-sm font-medium rounded-xl hover:bg-secondary/80 transition-colors">
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        {!editing && (
          <div className="flex gap-2 mt-4">
            {isOwnProfile ? (
              <>
                <button onClick={() => setEditing(true)} className="flex-1 py-2.5 bg-secondary text-sm font-semibold rounded-xl hover:bg-secondary/80 transition-colors">
                  Edit profile
                </button>
                <button onClick={() => navigateTo('settings')} className="p-2.5 bg-secondary rounded-xl hover:bg-secondary/80 transition-colors">
                  <SettingsIcon className="w-5 h-5" />
                </button>
                {profile.username === 'admin' && (
                  <button onClick={() => navigateTo('admin')} className="p-2.5 bg-secondary rounded-xl hover:bg-secondary/80 transition-colors">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                  </button>
                )}
              </>
            ) : (
              <>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={handleFollow}
                  disabled={followLoading}
                  className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all ${
                    profile.is_following
                      ? 'bg-secondary text-secondary-foreground hover:bg-destructive/10 hover:text-destructive'
                      : 'bg-foreground text-background hover:opacity-90'
                  }`}
                >
                  {profile.is_following ? 'Following' : 'Follow'}
                </motion.button>
                <button
                  onClick={() => navigateTo('messages', { userId: profile.id })}
                  className="flex-1 py-2.5 bg-secondary text-sm font-semibold rounded-xl hover:bg-secondary/80 transition-colors"
                >
                  Message
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border sticky top-0 bg-background z-10">
        <button
          onClick={() => setActiveTab('posts')}
          className={`flex-1 py-3.5 flex justify-center transition-colors ${activeTab === 'posts' ? 'border-b-2 border-foreground' : 'text-muted-foreground'}`}
        >
          <GridIcon className="w-5 h-5" />
        </button>
        <button
          onClick={() => setActiveTab('saved')}
          className={`flex-1 py-3.5 flex justify-center transition-colors ${activeTab === 'saved' ? 'border-b-2 border-foreground' : 'text-muted-foreground'}`}
        >
          <BookmarkIcon filled={activeTab === 'saved'} className="w-5 h-5" />
        </button>
      </div>

      {/* Posts Grid - 3 column, gap-free, square thumbnails */}
      {activeTab === 'posts' && (
        <div className="grid grid-cols-3 gap-[2px]">
          {posts.map((post: any, index: number) => (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.3) }}
              whileTap={{ scale: 0.95 }}
              className="aspect-square bg-muted relative cursor-pointer overflow-hidden"
              onClick={() => {
                const isVideo = post.type === 'video' || post.media_type === 'video'
                if (isVideo && post.media_url) {
                  navigateTo('reels', { postId: post.id })
                }
              }}
            >
              {(post.type === 'image' || post.media_type === 'image') && post.media_url ? (
                <img src={post.media_url} alt="" className="w-full h-full object-cover" loading="lazy" />
              ) : (post.type === 'video' || post.media_type === 'video') && post.media_url ? (
                <>
                  <video src={post.media_url} className="w-full h-full object-cover" muted preload="metadata" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-9 h-9 rounded-full bg-black/40 flex items-center justify-center backdrop-blur-[2px]">
                      <svg className="w-4 h-4 text-white ml-0.5" viewBox="0 0 24 24" fill="white">
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                    </div>
                  </div>
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center p-3 bg-muted">
                  <p className="text-[12px] text-muted-foreground text-center line-clamp-4 leading-snug">{post.caption}</p>
                </div>
              )}
              {/* Likes indicator */}
              {post.likes_count > 0 && (
                <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 bg-black/50 backdrop-blur-[2px] rounded-md px-1.5 py-0.5">
                  <HeartIcon filled className="w-3 h-3 text-white" />
                  <span className="text-[10px] text-white font-medium">{formatCount(post.likes_count)}</span>
                </div>
              )}
              {/* Multi-image indicator for carousel posts */}
              {post.media_count > 1 && (
                <div className="absolute top-1.5 right-1.5">
                  <svg className="w-4 h-4 text-white drop-shadow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <line x1="9" y1="3" x2="9" y2="21" />
                  </svg>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Empty Posts State */}
      {activeTab === 'posts' && posts.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
              <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
            </svg>
          </div>
          <p className="text-sm font-medium text-muted-foreground">
            {isOwnProfile ? 'Share your first post' : 'No posts yet'}
          </p>
          {isOwnProfile && (
            <button
              onClick={() => navigateTo('upload')}
              className="mt-3 px-5 py-2 bg-foreground text-background text-sm font-medium rounded-xl"
            >
              Create post
            </button>
          )}
        </div>
      )}

      {/* Saved Tab */}
      {activeTab === 'saved' && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <BookmarkIcon className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">Saved posts will appear here</p>
          <p className="text-xs text-muted-foreground/60 mt-1">Bookmark posts to save them</p>
        </div>
      )}
    </div>
  )
}
