import { NextRequest, NextResponse } from 'next/server'

// Simple in-memory cache
const cache = new Map<string, { data: any; timestamp: number }>()
const CACHE_TTL = 5 * 60 * 1000 // 5 minutes

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams
    const query = searchParams.get('q') || 'nepali song'
    const apiKey = process.env.NEXT_PUBLIC_YOUTUBE_API_KEY

    // Check cache
    const cacheKey = query.toLowerCase().trim()
    const cached = cache.get(cacheKey)
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json({ songs: cached.data })
    }

    // Strategy 1: Try YouTube Data API first (if key is valid)
    let songs: any[] = []
    if (apiKey) {
      songs = await searchYouTube(query, apiKey)
    }

    // Strategy 2: If YouTube API returned no results, use web search fallback
    if (songs.length === 0) {
      songs = await searchViaWebSearch(query)
    }

    // Strategy 3: If still no results, try generic fallback queries
    if (songs.length === 0) {
      const fallbacks = [
        'nepali song 2024',
        'nepali music',
        'nepal song trending',
        'hindi song',
        'bollywood music',
      ]
      for (const fallback of fallbacks) {
        // Try YouTube API first
        if (apiKey) {
          songs = await searchYouTube(fallback, apiKey)
        }
        // Then try web search
        if (songs.length === 0) {
          songs = await searchViaWebSearch(fallback)
        }
        if (songs.length > 0) break
      }
    }

    // Cache the results
    cache.set(cacheKey, { data: songs, timestamp: Date.now() })

    // Limit cache size
    if (cache.size > 100) {
      const oldest = Array.from(cache.entries()).sort((a, b) => a[1].timestamp - b[1].timestamp)[0]
      if (oldest) cache.delete(oldest[0])
    }

    return NextResponse.json({ songs })
  } catch (error) {
    console.error('Music search error:', error)
    return NextResponse.json({ error: 'Music search failed', songs: [] }, { status: 500 })
  }
}

/**
 * Search YouTube using the Data API v3
 */
async function searchYouTube(query: string, apiKey: string): Promise<any[]> {
  try {
    // Try with videoCategoryId filter first
    const params = new URLSearchParams({
      part: 'snippet',
      q: buildEnrichedQuery(query),
      type: 'video',
      maxResults: '15',
      videoEmbeddable: 'true',
      videoCategoryId: '10', // Music category
      key: apiKey,
    })

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
      { next: { revalidate: 3600 } }
    )

    // If videoCategoryId filter causes issues, retry without it
    if (response.status === 400) {
      return await searchYouTubeBasic(query, apiKey)
    }

    if (!response.ok) {
      return []
    }

    const data = await response.json()

    const videoIds = data.items
      ?.filter((item: any) => item.id?.videoId)
      .map((item: any) => item.id.videoId) || []

    if (videoIds.length === 0) return []

    // Fetch video details (duration)
    const details = await fetchVideoDetails(videoIds, apiKey)

    return data.items
      ?.map((item: any) => ({
        id: item.id.videoId,
        title: item.snippet.title,
        channel: item.snippet.channelTitle,
        thumbnail: item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
        publishedAt: item.snippet.publishedAt,
        duration: details[item.id.videoId]?.duration || null,
      }))
      .filter((item: any) => item.id) || []
  } catch {
    return []
  }
}

/**
 * Fallback search without videoCategoryId filter
 */
async function searchYouTubeBasic(query: string, apiKey: string): Promise<any[]> {
  try {
    const params = new URLSearchParams({
      part: 'snippet',
      q: buildEnrichedQuery(query),
      type: 'video',
      maxResults: '15',
      videoEmbeddable: 'true',
      key: apiKey,
    })

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
      { next: { revalidate: 3600 } }
    )

    if (!response.ok) return []

    const data = await response.json()

    return data.items?.map((item: any) => ({
      id: item.id.videoId,
      title: item.snippet.title,
      channel: item.snippet.channelTitle,
      thumbnail: item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
      publishedAt: item.snippet.publishedAt,
      duration: null,
    })).filter((item: any) => item.id) || []
  } catch {
    return []
  }
}

/**
 * Fetch video content details (duration) for filtering
 */
async function fetchVideoDetails(videoIds: string[], apiKey: string): Promise<Record<string, { duration: string }>> {
  try {
    const result: Record<string, { duration: string }> = {}
    for (let i = 0; i < videoIds.length; i += 50) {
      const batch = videoIds.slice(i, i + 50)
      const params = new URLSearchParams({
        part: 'contentDetails',
        id: batch.join(','),
        key: apiKey,
      })
      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?${params.toString()}`,
        { next: { revalidate: 3600 } }
      )
      if (!response.ok) continue
      const data = await response.json()
      for (const item of data.items || []) {
        result[item.id] = { duration: item.contentDetails?.duration || '' }
      }
    }
    return result
  } catch {
    return {}
  }
}

/**
 * Search for music using z-ai-web-dev-sdk web search.
 * Searches YouTube specifically and extracts video IDs from URLs.
 */
async function searchViaWebSearch(query: string): Promise<any[]> {
  try {
    const ZAI = (await import('z-ai-web-dev-sdk')).default
    const zai = await ZAI.create()

    // Search YouTube specifically for music
    const searchQuery = `${query} site:youtube.com`
    const results = await zai.functions.invoke('web_search', {
      query: searchQuery,
      num: 15,
    })

    if (!Array.isArray(results) || results.length === 0) {
      // Try without site filter
      const generalResults = await zai.functions.invoke('web_search', {
        query: `${query} youtube music video`,
        num: 15,
      })
      return extractYouTubeSongs(generalResults)
    }

    return extractYouTubeSongs(results)
  } catch (error) {
    console.error('Web search music error:', error)
    return []
  }
}

/**
 * Extract YouTube video information from web search results.
 * Parses YouTube URLs to get video IDs and constructs song objects.
 */
function extractYouTubeSongs(results: any[]): any[] {
  if (!Array.isArray(results)) return []

  const youtubeRegex = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  const songs: any[] = []
  const seenIds = new Set<string>()

  for (const result of results) {
    const url = result.url || ''
    const match = url.match(youtubeRegex)

    if (!match) continue

    const videoId = match[1]
    if (seenIds.has(videoId)) continue
    seenIds.add(videoId)

    // Clean up the title - remove YouTube suffixes and common noise
    let title = (result.name || '')
      .replace(/\s*[-–]\s*YouTube\s*$/i, '')
      .replace(/\s*\(\s*Official\s*(Music\s*)?Video\s*\)\s*/i, '')
      .replace(/\s*\[\s*Official\s*(Music\s*)?Video\s*\]\s*/i, '')
      .trim()

    // Extract channel name from snippet
    // YouTube search results often have format: "ChannelName · 5.2M views · 3 years ago"
    let channel = ''
    const snippet = result.snippet || ''

    // Try multiple patterns to extract channel name from snippet
    const patterns = [
      // Pattern: "ChannelName · ..." or "ChannelName - ..."
      /^([^\n·|—–-]+?)[\s]*[·|—–-]\s*\d/,
      // Pattern: "ChannelName\n..." 
      /^([^\n]+?)[\n]/,
      // Pattern: channel name before "·" separator
      /^([^.·]+?)[\s]*[·]/,
    ]

    for (const pattern of patterns) {
      const channelMatch = snippet.match(pattern)
      if (channelMatch && channelMatch[1].trim().length > 0 && channelMatch[1].trim().length < 80) {
        channel = channelMatch[1].trim()
        break
      }
    }

    // Fallback: extract from title pattern "Song - Artist" or "Artist - Song"
    if (!channel && title.includes(' - ')) {
      const parts = title.split(' - ')
      // Often the artist/channel is the second part after the song name
      // or the first part for "Artist - Song" format
      // Heuristic: if last part looks like a name (short, no "official" etc.), use it
      const lastPart = parts[parts.length - 1].trim()
      if (lastPart.length > 0 && lastPart.length < 60 && !/official|video|audio|lyric|remix|cover/i.test(lastPart)) {
        channel = lastPart
      } else if (parts[0].length > 0 && parts[0].length < 60) {
        channel = parts[0]
      }
    }

    if (!channel || channel === 'youtube.com' || channel === 'www.youtube.com' || channel === 'm.youtube.com') {
      channel = 'YouTube'
    }

    // Use YouTube thumbnail URL (no API key needed)
    const thumbnail = `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`

    songs.push({
      id: videoId,
      title: title || 'Unknown Song',
      channel,
      thumbnail,
      publishedAt: result.date || null,
      duration: null,
    })
  }

  return songs
}

/**
 * Build enriched search query with multiple strategies.
 * Appends helpful keywords to improve YouTube search results.
 */
function buildEnrichedQuery(originalQuery: string): string {
  const q = originalQuery.trim()

  // If the query already looks specific enough, use as-is
  if (q.split(/\s+/).length >= 3) return q

  // For short queries, add "song" to improve results
  if (!/\bsong\b|\bmusic\b|\btrack\b/i.test(q)) {
    return `${q} song`
  }

  return q
}
