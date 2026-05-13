import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams
    const query = searchParams.get('q') || 'nepali song'
    const apiKey = process.env.NEXT_PUBLIC_YOUTUBE_API_KEY

    if (!apiKey) {
      return NextResponse.json({ error: 'YouTube API key not configured' }, { status: 500 })
    }

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query)}&type=video&maxResults=20&key=${apiKey}`,
      { next: { revalidate: 3600 } }
    )

    if (!response.ok) {
      return NextResponse.json({ error: 'YouTube API request failed' }, { status: response.status })
    }

    const data = await response.json()

    const songs = data.items?.map((item: any) => ({
      id: item.id.videoId,
      title: item.snippet.title,
      channel: item.snippet.channelTitle,
      thumbnail: item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
      publishedAt: item.snippet.publishedAt,
    })) || []

    return NextResponse.json({ songs })
  } catch (error) {
    console.error('Music search error:', error)
    return NextResponse.json({ error: 'Music search failed' }, { status: 500 })
  }
}
