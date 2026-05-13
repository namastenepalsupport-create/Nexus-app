'use client'

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { BackIcon, NexusLogo } from './nexus-icons'

interface AdminStats {
  totalUsers: number
  totalPosts: number
  totalComments: number
  totalMessages: number
}

interface AdminData {
  stats: AdminStats
  recentPosts: any[]
  recentUsers: any[]
}

function formatCount(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return n.toString()
}

function formatTimeAgo(date: string) {
  const now = new Date()
  const past = new Date(date)
  const diff = now.getTime() - past.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`
  return past.toLocaleDateString()
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0 },
}

export function AdminDashboard() {
  const { user } = useAuthStore()
  const { navigateTo } = useAppStore()
  const [data, setData] = useState<AdminData | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'posts'>('overview')

  useEffect(() => {
    fetchAdminData()
  }, [])

  const fetchAdminData = async () => {
    try {
      const res = await fetch('/api/admin')
      const json = await res.json()
      if (res.ok) setData(json)
    } catch (err) {
      console.error('Fetch admin data error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleDeletePost = async (postId: string) => {
    try {
      const res = await fetch('/api/admin', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'post', id: postId }),
      })
      if (res.ok) {
        setData(prev => prev ? {
          ...prev,
          recentPosts: prev.recentPosts.filter((p: any) => p.id !== postId),
          stats: { ...prev.stats, totalPosts: prev.stats.totalPosts - 1 }
        } : prev)
      }
    } catch (err) {
      console.error('Delete post error:', err)
    }
  }

  const handleDeleteUser = async (userId: string) => {
    try {
      const res = await fetch('/api/admin', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'user', id: userId }),
      })
      if (res.ok) {
        setData(prev => prev ? {
          ...prev,
          recentUsers: prev.recentUsers.filter((u: any) => u.id !== userId),
          stats: { ...prev.stats, totalUsers: prev.stats.totalUsers - 1 }
        } : prev)
      }
    } catch (err) {
      console.error('Delete user error:', err)
    }
  }

  if (!user || user.username !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
        <svg className="w-16 h-16 text-neutral-200 mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        <h3 className="font-semibold text-lg mb-1">Access denied</h3>
        <p className="text-sm text-neutral-400">Only admins can access this page</p>
        <button onClick={() => navigateTo('home')} className="mt-4 px-6 py-2 bg-black text-white text-sm rounded-xl hover:bg-neutral-800 transition-colors">
          Go home
        </button>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <motion.div
          className="w-8 h-8 border-2 border-neutral-200 border-t-black rounded-full"
          animate={{ rotate: 360 }}
          transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
        />
      </div>
    )
  }

  const statCards = [
    {
      label: 'Users',
      value: data?.stats.totalUsers || 0,
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
      ),
    },
    {
      label: 'Posts',
      value: data?.stats.totalPosts || 0,
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <circle cx="8.5" cy="8.5" r="1.5"/>
          <polyline points="21 15 16 10 5 21"/>
        </svg>
      ),
    },
    {
      label: 'Comments',
      value: data?.stats.totalComments || 0,
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M21 11.5C21 16.1944 17.1944 20 12.5 20C11.0165 20 9.61843 19.6376 8.38746 19H4L5.5 15.1372C4.87505 14.0681 4.5 12.8283 4.5 11.5C4.5 6.80558 8.30558 3 13 3C17.6944 3 21 6.80558 21 11.5Z"/>
        </svg>
      ),
    },
    {
      label: 'Messages',
      value: data?.stats.totalMessages || 0,
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
          <polyline points="22,6 12,13 2,6"/>
        </svg>
      ),
    },
  ]

  return (
    <div className="min-h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-100">
        <button onClick={() => navigateTo('home')} className="p-1 hover:bg-neutral-100 rounded-full transition-colors">
          <BackIcon className="w-5 h-5" />
        </button>
        <NexusLogo className="w-6 h-6" />
        <h2 className="font-semibold text-sm">Admin Dashboard</h2>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 px-4 py-3">
        {(['overview', 'users', 'posts'] as const).map(tab => (
          <motion.button
            key={tab}
            whileTap={{ scale: 0.95 }}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === tab ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-600'
            }`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </motion.button>
        ))}
      </div>

      <div className="px-4 pb-4">
        {activeTab === 'overview' && data && (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-4"
          >
            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-3">
              {statCards.map((stat) => (
                <motion.div
                  key={stat.label}
                  variants={itemVariants}
                  className="bg-neutral-50 rounded-2xl p-4"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-neutral-500">{stat.icon}</span>
                    <span className="text-xs text-neutral-400">{stat.label}</span>
                  </div>
                  <p className="text-2xl font-bold">{formatCount(stat.value)}</p>
                </motion.div>
              ))}
            </div>

            {/* Recent Users */}
            <motion.div variants={itemVariants}>
              <h3 className="text-sm font-semibold mb-3">Recent Users</h3>
              <div className="bg-neutral-50 rounded-2xl overflow-hidden divide-y divide-neutral-100">
                {data.recentUsers.slice(0, 5).map((u: any) => (
                  <div key={u.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-9 h-9 rounded-full bg-neutral-200 overflow-hidden flex-shrink-0">
                      {u.profile_image ? (
                        <img src={u.profile_image} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="text-xs text-neutral-500">{u.username?.[0]?.toUpperCase()}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{u.username}</p>
                      <p className="text-xs text-neutral-400">{formatTimeAgo(u.created_at)}</p>
                    </div>
                  </div>
                ))}
                {data.recentUsers.length === 0 && (
                  <div className="px-4 py-6 text-center">
                    <p className="text-xs text-neutral-400">No users yet</p>
                  </div>
                )}
              </div>
            </motion.div>

            {/* Recent Posts Preview */}
            <motion.div variants={itemVariants}>
              <h3 className="text-sm font-semibold mb-3">Recent Posts</h3>
              <div className="bg-neutral-50 rounded-2xl overflow-hidden divide-y divide-neutral-100">
                {data.recentPosts.slice(0, 3).map((post: any) => (
                  <div key={post.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold">{post.user?.username}</span>
                        <span className="text-[10px] text-neutral-400">{formatTimeAgo(post.created_at)}</span>
                      </div>
                      <p className="text-xs text-neutral-500 mt-0.5 line-clamp-1">{post.caption || 'No caption'}</p>
                    </div>
                    <div className="flex items-center gap-2 text-neutral-400">
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                        <path d="M12 21C12 21 3 13.5 3 8.5C3 5.42 5.42 3 8.5 3C10.24 3 11.91 3.81 12 5C12.09 3.81 13.76 3 15.5 3C18.58 3 21 5.42 21 8.5C21 13.5 12 21 12 21Z"/>
                      </svg>
                      <span className="text-[10px]">{post.likes_count || 0}</span>
                    </div>
                  </div>
                ))}
                {data.recentPosts.length === 0 && (
                  <div className="px-4 py-6 text-center">
                    <p className="text-xs text-neutral-400">No posts yet</p>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}

        {activeTab === 'users' && data && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="space-y-2">
              {data.recentUsers.map((u: any, index: number) => (
                <motion.div
                  key={u.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.04 }}
                  className="flex items-center gap-3 p-3 bg-neutral-50 rounded-xl"
                >
                  <div className="w-10 h-10 rounded-full bg-neutral-200 overflow-hidden flex-shrink-0">
                    {u.profile_image ? (
                      <img src={u.profile_image} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <span className="text-sm text-neutral-500">{u.username?.[0]?.toUpperCase()}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold">{u.username}</p>
                    <p className="text-xs text-neutral-400">{u.email}</p>
                    <p className="text-xs text-neutral-300">{u.followers_count || 0} followers</p>
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    onClick={() => handleDeleteUser(u.id)}
                    className="px-3 py-1.5 bg-red-50 text-red-500 text-xs font-medium rounded-lg hover:bg-red-100 transition-colors flex-shrink-0"
                  >
                    Remove
                  </motion.button>
                </motion.div>
              ))}
              {data.recentUsers.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12">
                  <svg className="w-12 h-12 text-neutral-200 mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
                    <path d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21"/>
                    <circle cx="12" cy="7" r="4"/>
                  </svg>
                  <p className="text-sm text-neutral-400">No users found</p>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {activeTab === 'posts' && data && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="space-y-2">
              {data.recentPosts.map((post: any, index: number) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.04 }}
                  className="p-3 bg-neutral-50 rounded-xl"
                >
                  <div className="flex items-start gap-3">
                    {post.media_url && (
                      <div className="w-16 h-16 rounded-lg overflow-hidden bg-neutral-200 flex-shrink-0">
                        {post.type === 'image' ? (
                          <img src={post.media_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <svg className="w-6 h-6 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                              <rect x="2" y="4" width="20" height="16" rx="3"/>
                              <path d="M10 8.5V15.5L15.5 12L10 8.5Z" fill="currentColor"/>
                            </svg>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold">{post.user?.username}</span>
                        <span className="text-[10px] text-neutral-400">{formatTimeAgo(post.created_at)}</span>
                      </div>
                      <p className="text-xs text-neutral-600 mt-0.5 line-clamp-2">{post.caption || 'No caption'}</p>
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-[10px] text-neutral-400 flex items-center gap-1">
                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                            <path d="M12 21C12 21 3 13.5 3 8.5C3 5.42 5.42 3 8.5 3C10.24 3 11.91 3.81 12 5C12.09 3.81 13.76 3 15.5 3C18.58 3 21 5.42 21 8.5C21 13.5 12 21 12 21Z"/>
                          </svg>
                          {post.likes_count || 0}
                        </span>
                        <span className="text-[10px] text-neutral-400 flex items-center gap-1">
                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                            <path d="M21 11.5C21 16.1944 17.1944 20 12.5 20C11.0165 20 9.61843 19.6376 8.38746 19H4L5.5 15.1372C4.87505 14.0681 4.5 12.8283 4.5 11.5C4.5 6.80558 8.30558 3 13 3C17.6944 3 21 6.80558 21 11.5Z"/>
                          </svg>
                          {post.comments_count || 0}
                        </span>
                      </div>
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.9 }}
                      onClick={() => handleDeletePost(post.id)}
                      className="px-3 py-1.5 bg-red-50 text-red-500 text-xs font-medium rounded-lg hover:bg-red-100 transition-colors flex-shrink-0"
                    >
                      Delete
                    </motion.button>
                  </div>
                </motion.div>
              ))}
              {data.recentPosts.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12">
                  <svg className="w-12 h-12 text-neutral-200 mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
                    <rect x="3" y="3" width="18" height="18" rx="2"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <polyline points="21 15 16 10 5 21"/>
                  </svg>
                  <p className="text-sm text-neutral-400">No posts found</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}
