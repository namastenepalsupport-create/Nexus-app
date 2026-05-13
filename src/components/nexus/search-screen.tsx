'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/stores/auth-store'
import { useAppStore } from '@/stores/app-store'
import { SearchIcon } from './nexus-icons'

interface SearchResult {
  users: any[]
  posts: any[]
  hashtags: string[]
}

function formatCount(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return n.toString()
}

const trendingHashtags = ['#nepal', '#nexus', '#photography', '#travel', '#nature', '#kathmandu', '#food', '#music', '#art', '#fashion']

export function SearchScreen() {
  const { user } = useAuthStore()
  const { navigateTo } = useAppStore()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'all' | 'users' | 'posts' | 'hashtags'>('all')
  const [recentSearches, setRecentSearches] = useState<string[]>([])

  useEffect(() => {
    const saved = localStorage.getItem('nexus_recent_searches')
    if (saved) setRecentSearches(JSON.parse(saved))
  }, [])

  const handleSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults(null)
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`)
      const data = await res.json()
      if (res.ok) setResults(data.results)

      // Save to recent searches
      const updated = [searchQuery.trim(), ...recentSearches.filter(s => s !== searchQuery.trim())].slice(0, 5)
      setRecentSearches(updated)
      localStorage.setItem('nexus_recent_searches', JSON.stringify(updated))
    } catch (err) {
      console.error('Search error:', err)
    } finally {
      setLoading(false)
    }
  }, [recentSearches])

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim()) handleSearch(query)
    }, 500)
    return () => clearTimeout(timer)
  }, [query, handleSearch])

  return (
    <div className="min-h-[calc(100vh-8rem)]">
      {/* Search Bar */}
      <div className="px-4 pt-4 pb-2 sticky top-0 bg-white z-10">
        <div className="relative">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search users, posts, hashtags..."
            className="w-full pl-10 pr-4 py-3 bg-neutral-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-black/10 transition-all"
          />
          {query && (
            <button
              onClick={() => { setQuery(''); setResults(null) }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1"
            >
              <svg className="w-4 h-4 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Results Tabs */}
      {results && (
        <div className="flex gap-1 px-4 py-2">
          {(['all', 'users', 'posts', 'hashtags'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === tab ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-600'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      )}

      <div className="px-4 pb-4">
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="py-8 text-center">
              <div className="w-6 h-6 border-2 border-neutral-200 border-t-black rounded-full animate-spin mx-auto" />
            </motion.div>
          ) : results ? (
            <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {/* Users */}
              {(activeTab === 'all' || activeTab === 'users') && results.users.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold mb-3">People</h3>
                  <div className="space-y-2">
                    {results.users.map((u: any) => (
                      <button
                        key={u.id}
                        onClick={() => navigateTo('user-profile', { userId: u.id })}
                        className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-neutral-50 transition-colors text-left"
                      >
                        <div className="w-11 h-11 rounded-full bg-neutral-100 overflow-hidden flex-shrink-0">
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
                          {u.bio && <p className="text-xs text-neutral-400 truncate">{u.bio}</p>}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Posts */}
              {(activeTab === 'all' || activeTab === 'posts') && results.posts.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold mb-3">Posts</h3>
                  <div className="grid grid-cols-3 gap-0.5">
                    {results.posts.map((post: any) => (
                      <div key={post.id} className="aspect-square bg-neutral-100 relative overflow-hidden">
                        {post.type === 'image' && post.media_url ? (
                          <img src={post.media_url} alt="" className="w-full h-full object-cover" />
                        ) : post.type === 'video' && post.media_url ? (
                          <div className="w-full h-full relative">
                            <video src={post.media_url} className="w-full h-full object-cover" />
                            <svg className="absolute top-1 right-1 w-4 h-4 text-white drop-shadow" viewBox="0 0 24 24" fill="currentColor">
                              <polygon points="5 3 19 12 5 21 5 3"/>
                            </svg>
                          </div>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center p-2">
                            <p className="text-[10px] text-neutral-500 text-center line-clamp-3">{post.caption}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Hashtags */}
              {(activeTab === 'all' || activeTab === 'hashtags') && results.hashtags.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-semibold mb-3">Hashtags</h3>
                  <div className="flex flex-wrap gap-2">
                    {results.hashtags.map((tag: string) => (
                      <button
                        key={tag}
                        onClick={() => { setQuery(tag); handleSearch(tag) }}
                        className="px-3 py-1.5 bg-neutral-100 rounded-full text-sm text-neutral-700 hover:bg-neutral-200 transition-colors"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.users.length === 0 && results.posts.length === 0 && results.hashtags.length === 0 && (
                <div className="py-12 text-center">
                  <p className="text-neutral-400 text-sm">No results found</p>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div key="default" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {/* Recent Searches */}
              {recentSearches.length > 0 && (
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold">Recent</h3>
                    <button
                      onClick={() => { setRecentSearches([]); localStorage.removeItem('nexus_recent_searches') }}
                      className="text-xs text-neutral-400 hover:text-neutral-600"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="space-y-1">
                    {recentSearches.map(search => (
                      <button
                        key={search}
                        onClick={() => { setQuery(search); handleSearch(search) }}
                        className="w-full flex items-center gap-3 py-2 hover:bg-neutral-50 rounded-lg transition-colors text-left"
                      >
                        <svg className="w-4 h-4 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                          <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
                        </svg>
                        <span className="text-sm">{search}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Trending */}
              <div>
                <h3 className="text-sm font-semibold mb-3">Trending</h3>
                <div className="flex flex-wrap gap-2">
                  {trendingHashtags.map(tag => (
                    <button
                      key={tag}
                      onClick={() => { setQuery(tag); handleSearch(tag) }}
                      className="px-3 py-1.5 bg-neutral-100 rounded-full text-sm hover:bg-neutral-200 transition-colors"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Explore Grid (sample posts) */}
              <div className="mt-6">
                <h3 className="text-sm font-semibold mb-3">Explore</h3>
                <div className="grid grid-cols-3 gap-0.5">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <div key={i} className="aspect-square bg-neutral-100 rounded-sm" />
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
