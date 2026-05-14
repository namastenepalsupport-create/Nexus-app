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

    // Try primary search
    let songs = await searchYouTube(query, apiKey)

    // If no results, try fallback queries
    if (songs.length === 0) {
      const fallbacks = ['nepali song', 'nepal music', 'hindi song']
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

async function searchYouTube(query: string, apiKey: string): Promise<any[]> {
  try {
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query)}&type=video&maxResults=15&videoEmbeddable=true&key=${apiKey}`,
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
    })).filter((item: any) => item.id) || []
  } catch {
    return []
  }
}
