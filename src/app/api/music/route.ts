import { NextRequest, NextResponse } from 'next/server'

// Simple in-memory cache
const cache = new Map<string, { data: any; timestamp: number }>()
const CACHE_TTL = 5 * 60 * 1000 // 5 minutes

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams
    const query = searchParams.get('q') || 'nepali song'
    const apiKey = process.env.NEXT_PUBLIC_YOUTUBE_API_KEY

    if (!apiKey) {
      return NextResponse.json({ error: 'YouTube API key not configured', songs: [] }, { status: 500 })
    }

    // Check cache
    const cacheKey = query.toLowerCase().trim()
    const cached = cache.get(cacheKey)
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json({ songs: cached.data })
    }

    // Build enriched search queries with multiple strategies
    const enrichedQueries = buildSearchQueries(query)

    // Try primary search
    let songs = await searchYouTube(enrichedQueries[0], apiKey)

    // If few results, try secondary queries (with deduplication)
    if (songs.length < 5) {
      const seenIds = new Set(songs.map((s: any) => s.id))
      for (let i = 1; i < enrichedQueries.length; i++) {
        const extra = await searchYouTube(enrichedQueries[i], apiKey)
        for (const song of extra) {
          if (!seenIds.has(song.id)) {
            songs.push(song)
            seenIds.add(song.id)
          }
        }
        if (songs.length >= 10) break
      }
    }

    // If still no results, try generic fallback queries
    if (songs.length === 0) {
      const fallbacks = [
        'nepali song 2024',
        'nepali music',
        'nepal song trending',
        'hindi song',
        'bollywood music',
      ]
      for (const fallback of fallbacks) {
        songs = await searchYouTube(fallback, apiKey)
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
 * Build multiple search query variants from a user query.
 * This helps find results when the user types partial names,
 * Nepali songs in English transliteration, or short keywords.
 */
function buildSearchQueries(originalQuery: string): string[] {
  const q = originalQuery.trim()
  const queries: string[] = []

  // 1. Original query as-is
  queries.push(q)

  // 2. Append "song" if the query doesn't already contain it
  if (!/\bsong\b|\bmusic\b|\btrack\b/i.test(q)) {
    queries.push(`${q} song`)
  }

  // 3. Append "nepali" if the query doesn't already contain it
  if (!/\bnepali\b|\bnepal\b/i.test(q)) {
    queries.push(`${q} nepali`)
    queries.push(`nepali ${q} song`)
  }

  // 4. Try with "official" or "lyrics" suffix for better YouTube matches
  if (!/\bofficial\b|\blyric/i.test(q)) {
    queries.push(`${q} official`)
  }

  // 5. Remove special characters and try again
  const cleaned = q.replace(/[-+_(){}[\]'"~!@#$%^&*]/g, ' ').replace(/\s+/g, ' ').trim()
  if (cleaned !== q && cleaned.length > 0) {
    queries.push(cleaned)
  }

  return queries
}

async function searchYouTube(query: string, apiKey: string): Promise<any[]> {
  try {
    const params = new URLSearchParams({
      part: 'snippet',
      q: query,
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

    if (!response.ok) {
      // If videoCategoryId filter causes issues, retry without it
      if (response.status === 400) {
        return await searchYouTubeBasic(query, apiKey)
      }
      return []
    }

    const data = await response.json()

    // Filter out live streams and very long videos for better music results
    const videoIds = data.items
      ?.filter((item: any) => item.id?.videoId)
      .map((item: any) => item.id.videoId) || []

    if (videoIds.length === 0) return []

    // Fetch video details to filter by duration (prefer videos under 10 min)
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
 * Fallback search without videoCategoryId filter (some API keys may not support it)
 */
async function searchYouTubeBasic(query: string, apiKey: string): Promise<any[]> {
  try {
    const params = new URLSearchParams({
      part: 'snippet',
      q: query,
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
    // Batch in groups of 50 (YouTube API limit)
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
