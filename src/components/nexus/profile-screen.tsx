'use client'

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { BackIcon, GridIcon, SettingsIcon, HeartIcon, BookmarkIcon } from './nexus-icons'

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
        // Update auth store
        useAuthStore.getState().setUser(data.profile)
      }
    } catch (err) {
      console.error('Save profile error:', err)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-neutral-200 border-t-black rounded-full animate-spin" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
        <h3 className="font-semibold">User not found</h3>
        <button onClick={() => navigateTo('home')} className="mt-4 px-6 py-2 bg-black text-white text-sm rounded-xl">
          Go home
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-[calc(100vh-8rem)]">
      {/* Header */}
      {!isOwnProfile && (
        <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-100">
          <button onClick={() => navigateTo('home')} className="p-1 hover:bg-neutral-100 rounded-full">
            <BackIcon className="w-5 h-5" />
          </button>
          <h2 className="font-semibold text-sm">{profile.username}</h2>
        </div>
      )}

      {/* Profile Info */}
      <div className="px-4 py-4">
        <div className="flex items-center gap-6">
          <div className="relative">
            <div className="w-20 h-20 rounded-full bg-neutral-100 overflow-hidden">
              {profile.profile_image ? (
                <img src={profile.profile_image} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <span className="text-2xl text-neutral-400">{profile.username?.[0]?.toUpperCase()}</span>
                </div>
              )}
            </div>
            {editing && (
              <label className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-full cursor-pointer">
                <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                  <circle cx="12" cy="13" r="4"/>
                </svg>
                <input type="file" accept="image/*" onChange={e => setEditImage(e.target.files?.[0] || null)} className="hidden" />
              </label>
            )}
          </div>
          <div className="flex-1 flex justify-around">
            <div className="text-center">
              <div className="text-lg font-bold">{formatCount(profile.posts_count || 0)}</div>
              <div className="text-xs text-neutral-500">Posts</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold">{formatCount(profile.followers_count)}</div>
              <div className="text-xs text-neutral-500">Followers</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold">{formatCount(profile.following_count)}</div>
              <div className="text-xs text-neutral-500">Following</div>
            </div>
          </div>
        </div>

        {/* Username & Bio */}
        {!editing ? (
          <div className="mt-3">
            <h3 className="font-semibold text-sm">{profile.username}</h3>
            {profile.bio && <p className="text-sm text-neutral-600 mt-0.5">{profile.bio}</p>}
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <input
              value={editUsername}
              onChange={e => setEditUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
              className="w-full px-3 py-2 rounded-lg border border-neutral-200 text-sm outline-none focus:border-black"
              placeholder="Username"
            />
            <textarea
              value={editBio}
              onChange={e => setEditBio(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-neutral-200 text-sm outline-none focus:border-black resize-none"
              rows={2}
              placeholder="Bio"
            />
            <div className="flex gap-2">
              <button onClick={handleSaveProfile} className="flex-1 py-2 bg-black text-white text-xs font-medium rounded-lg">Save</button>
              <button onClick={() => setEditing(false)} className="flex-1 py-2 bg-neutral-100 text-neutral-600 text-xs font-medium rounded-lg">Cancel</button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        {!editing && (
          <div className="flex gap-2 mt-3">
            {isOwnProfile ? (
              <>
                <button onClick={() => setEditing(true)} className="flex-1 py-2 bg-neutral-100 text-sm font-medium rounded-lg hover:bg-neutral-200 transition-colors">
                  Edit profile
                </button>
                <button onClick={() => navigateTo('settings')} className="p-2 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors">
                  <SettingsIcon className="w-5 h-5" />
                </button>
                {profile.username === 'admin' && (
                  <button onClick={() => navigateTo('admin')} className="p-2 bg-neutral-100 rounded-lg hover:bg-neutral-200 transition-colors">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                    </svg>
                  </button>
                )}
              </>
            ) : (
              <button
                onClick={handleFollow}
                disabled={followLoading}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                  profile.is_following
                    ? 'bg-neutral-100 text-neutral-700 hover:bg-red-50 hover:text-red-500'
                    : 'bg-black text-white hover:bg-neutral-800'
                }`}
              >
                {profile.is_following ? 'Following' : 'Follow'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-neutral-100">
        <button
          onClick={() => setActiveTab('posts')}
          className={`flex-1 py-3 flex justify-center transition-colors ${activeTab === 'posts' ? 'border-b-2 border-black' : 'text-neutral-400'}`}
        >
          <GridIcon className="w-5 h-5" />
        </button>
        <button
          onClick={() => setActiveTab('saved')}
          className={`flex-1 py-3 flex justify-center transition-colors ${activeTab === 'saved' ? 'border-b-2 border-black' : 'text-neutral-400'}`}
        >
          <BookmarkIcon filled={activeTab === 'saved'} className="w-5 h-5" />
        </button>
      </div>

      {/* Posts Grid */}
      {activeTab === 'posts' && (
        <div className="grid grid-cols-3 gap-0.5">
          {posts.map((post: any) => (
            <motion.div
              key={post.id}
              whileTap={{ scale: 0.95 }}
              className="aspect-square bg-neutral-100 relative cursor-pointer overflow-hidden"
              onClick={() => navigateTo('home')}
            >
              {(post.type === 'image' || post.media_type === 'image') && post.media_url ? (
                <img src={post.media_url} alt="" className="w-full h-full object-cover" loading="lazy" />
              ) : (post.type === 'video' || post.media_type === 'video') && post.media_url ? (
                <div className="w-full h-full flex items-center justify-center">
                  <video src={post.media_url} className="w-full h-full object-cover" muted />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <svg className="w-8 h-8 text-white drop-shadow-lg" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="5 3 19 12 5 21 5 3"/>
                    </svg>
                  </div>
                </div>
              ) : (
                <div className="w-full h-full flex items-center justify-center p-2">
                  <p className="text-xs text-neutral-500 text-center line-clamp-3">{post.caption}</p>
                </div>
              )}
              {post.likes_count > 0 && (
                <div className="absolute bottom-1 left-1 flex items-center gap-0.5 bg-black/50 rounded px-1.5 py-0.5">
                  <HeartIcon filled className="w-3 h-3 text-white" />
                  <span className="text-[10px] text-white">{formatCount(post.likes_count)}</span>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {activeTab === 'posts' && posts.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <svg className="w-12 h-12 text-neutral-300 mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
            <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
          </svg>
          <p className="text-sm text-neutral-400">No posts yet</p>
        </div>
      )}

      {activeTab === 'saved' && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <BookmarkIcon className="w-12 h-12 text-neutral-300 mb-3" />
          <p className="text-sm text-neutral-400">Saved posts will appear here</p>
        </div>
      )}
    </div>
  )
}
