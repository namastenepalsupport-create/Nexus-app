'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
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
  const { navigateTo } = useAppStore()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'all' | 'users' | 'posts' | 'hashtags'>('all')
  const [recentSearches, setRecentSearches] = useState<string[]>([])
  const [explorePosts, setExplorePosts] = useState<any[]>([])
  const [exploreLoading, setExploreLoading] = useState(true)

  useEffect(() => {
    const saved = localStorage.getItem('nexus_recent_searches')
    if (saved) setRecentSearches(JSON.parse(saved))
  }, [])

  // Fetch all posts for the Explore grid
  useEffect(() => {
    fetchExplorePosts()
  }, [])

  const fetchExplorePosts = async () => {
    setExploreLoading(true)
    try {
      const res = await fetch('/api/search?explore=true')
      const data = await res.json()
      if (res.ok && data.results?.posts) {
        setExplorePosts(data.results.posts)
      }
    } catch (err) {
      console.error('Fetch explore posts error:', err)
    } finally {
      setExploreLoading(false)
    }
  }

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

  const getPostType = (post: any) => post.type || post.media_type || 'text'

  return (
    <div className="min-h-[calc(100vh-8rem)]">
      {/* Search Bar */}
      <div className="px-4 pt-4 pb-2 sticky top-0 bg-background z-10">
        <div className="relative">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search users, posts, hashtags..."
            className="w-full pl-10 pr-4 py-3 bg-secondary rounded-xl text-sm outline-none focus:ring-2 focus:ring-ring transition-all placeholder:text-muted-foreground"
          />
          {query && (
            <button
              onClick={() => { setQuery(''); setResults(null) }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1"
            >
              <svg className="w-4 h-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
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
                activeTab === tab ? 'bg-foreground text-background' : 'bg-secondary text-muted-foreground'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      )}

      <div className="px-4 pb-4 relative">
        {/* Loading overlay spinner — only shows when loading new results, does NOT unmount existing results */}
        {loading && !results && (
          <div className="py-8 text-center">
            <div className="w-6 h-6 border-2 border-muted border-t-foreground rounded-full animate-spin mx-auto" />
          </div>
        )}
        {loading && results && (
          <div className="flex justify-center py-2">
            <div className="w-4 h-4 border-2 border-muted border-t-foreground rounded-full animate-spin" />
          </div>
        )}

        {/* Search Results — persists even when loading new results */}
        {results && (
          <div>
            {/* Users */}
            {(activeTab === 'all' || activeTab === 'users') && results.users.length > 0 && (
              <div className="mb-6">
                <h3 className="text-sm font-semibold mb-3">People</h3>
                <div className="space-y-2">
                  <AnimatePresence mode="popLayout">
                  {results.users.map((u: any) => (
                    <motion.button
                      key={u.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2, layout: { duration: 0.2 } }}
                      onClick={() => navigateTo('user-profile', { userId: u.id })}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-accent transition-colors text-left"
                    >
                      <div className="w-11 h-11 rounded-full bg-muted overflow-hidden flex-shrink-0">
                        {u.profile_image ? (
                          <img src={u.profile_image} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <span className="text-sm text-muted-foreground">{u.username?.[0]?.toUpperCase()}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold">{u.username}</p>
                        {u.bio && <p className="text-xs text-muted-foreground truncate">{u.bio}</p>}
                      </div>
                    </motion.button>
                  ))}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* Posts */}
            {(activeTab === 'all' || activeTab === 'posts') && results.posts.length > 0 && (
              <div className="mb-6">
                <h3 className="text-sm font-semibold mb-3">Posts</h3>
                <div className="grid grid-cols-3 gap-0.5">
                  <AnimatePresence mode="popLayout">
                  {results.posts.map((post: any) => {
                    const pType = getPostType(post)
                    const isVideo = pType === 'video' && post.media_url
                    return (
                      <motion.div
                        key={post.id}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15, layout: { duration: 0.15 } }}
                        className="aspect-square bg-muted relative overflow-hidden cursor-pointer"
                        onClick={() => {
                          if (isVideo) {
                            navigateTo('reels', { postId: post.id })
                          }
                        }}
                      >
                        {pType === 'image' && post.media_url ? (
                          <img src={post.media_url} alt="" className="w-full h-full object-cover" />
                        ) : isVideo ? (
                          <div className="w-full h-full relative">
                            <video src={post.media_url} className="w-full h-full object-cover" muted />
                            <svg className="absolute top-1 right-1 w-4 h-4 text-white drop-shadow" viewBox="0 0 24 24" fill="currentColor">
                              <polygon points="5 3 19 12 5 21 5 3"/>
                            </svg>
                          </div>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center p-2">
                            <p className="text-[10px] text-muted-foreground text-center line-clamp-3">{post.caption}</p>
                          </div>
                        )}
                      </motion.div>
                    )
                  })}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {/* Hashtags */}
            {(activeTab === 'all' || activeTab === 'hashtags') && results.hashtags.length > 0 && (
              <div className="mb-6">
                <h3 className="text-sm font-semibold mb-3">Hashtags</h3>
                <div className="flex flex-wrap gap-2">
                  <AnimatePresence mode="popLayout">
                  {results.hashtags.map((tag: string) => (
                    <motion.button
                      key={tag}
                      layout
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.15, layout: { duration: 0.15 } }}
                      onClick={() => { setQuery(tag); handleSearch(tag) }}
                      className="px-3 py-1.5 bg-secondary rounded-full text-sm text-foreground hover:bg-accent transition-colors"
                    >
                      {tag}
                    </motion.button>
                  ))}
                  </AnimatePresence>
                </div>
              </div>
            )}

            {results.users.length === 0 && results.posts.length === 0 && results.hashtags.length === 0 && !loading && (
              <div className="py-12 text-center">
                <p className="text-muted-foreground text-sm">No results found</p>
              </div>
            )}
          </div>
        )}

        {/* Default state — Recent, Trending, Explore — only when no results */}
        {!results && !loading && (
          <div>
            {/* Recent Searches */}
            {recentSearches.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold">Recent</h3>
                  <button
                    onClick={() => { setRecentSearches([]); localStorage.removeItem('nexus_recent_searches') }}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Clear all
                  </button>
                </div>
                <div className="space-y-1">
                  {recentSearches.map(search => (
                    <button
                      key={search}
                      onClick={() => { setQuery(search); handleSearch(search) }}
                      className="w-full flex items-center gap-3 py-2 hover:bg-accent rounded-lg transition-colors text-left"
                    >
                      <svg className="w-4 h-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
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
                    className="px-3 py-1.5 bg-secondary rounded-full text-sm hover:bg-accent transition-colors"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Explore Grid — actual posts from the API */}
            <div className="mt-6">
              <h3 className="text-sm font-semibold mb-3">Explore</h3>
              {exploreLoading ? (
                <div className="grid grid-cols-3 gap-0.5">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <div key={i} className="aspect-square bg-muted rounded-sm" />
                  ))}
                </div>
              ) : explorePosts.length > 0 ? (
                <div className="grid grid-cols-3 gap-0.5">
                  {explorePosts.map((post: any) => {
                    const pType = getPostType(post)
                    const isVideo = pType === 'video' && post.media_url
                    return (
                      <div key={post.id} className="aspect-square bg-muted relative overflow-hidden cursor-pointer"
                        onClick={() => {
                          if (isVideo) {
                            navigateTo('reels', { postId: post.id })
                          } else {
                            navigateTo('user-profile', { userId: post.user_id })
                          }
                        }}
                      >
                        {pType === 'image' && post.media_url ? (
                          <img src={post.media_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                        ) : isVideo ? (
                          <div className="w-full h-full relative">
                            <video src={post.media_url} className="w-full h-full object-cover" muted />
                            <svg className="absolute top-1 right-1 w-4 h-4 text-white drop-shadow" viewBox="0 0 24 24" fill="currentColor">
                              <polygon points="5 3 19 12 5 21 5 3"/>
                            </svg>
                          </div>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center p-2">
                            <p className="text-[10px] text-muted-foreground text-center line-clamp-3">{post.caption}</p>
                          </div>
                        )}
                        {post.likes_count > 0 && (
                          <div className="absolute bottom-1 left-1 flex items-center gap-0.5 bg-black/50 rounded px-1 py-0.5">
                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                            </svg>
                            <span className="text-[10px] text-white">{formatCount(post.likes_count)}</span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-0.5">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <div key={i} className="aspect-square bg-muted rounded-sm flex items-center justify-center">
                      <svg className="w-6 h-6 text-muted-foreground/40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1}>
                        <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                      </svg>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
