import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const searchParams = req.nextUrl.searchParams
    const query = searchParams.get('q')
    const type = searchParams.get('type') || 'all' // all, users, posts, hashtags
    const explore = searchParams.get('explore') // fetch all posts for explore tab

    // If explore mode, return all posts for the explore grid
    if (explore === 'true') {
      const { data: posts, error } = await supabaseServer
        .from('posts')
        .select(`
          *,
          user:profiles(id, username, profile_image)
        `)
        .order('created_at', { ascending: false })
        .limit(50)

      if (error) {
        return NextResponse.json({ results: { users: [], posts: [], hashtags: [] } })
      }

      // Normalize media_type → type for frontend
      const normalizedPosts = posts?.map(post => ({
        ...post,
        type: post.media_type || 'text',
      })) || []

      return NextResponse.json({ results: { users: [], posts: normalizedPosts, hashtags: [] } })
    }

    if (!query) {
      return NextResponse.json({ error: 'Search query is required' }, { status: 400 })
    }

    const results: any = { users: [], posts: [], hashtags: [] }

    if (type === 'all' || type === 'users') {
      const { data: users } = await supabaseServer
        .from('profiles')
        .select('*')
        .or(`username.ilike.%${query}%,bio.ilike.%${query}%,full_name.ilike.%${query}%`)
        .limit(20)
      results.users = users || []
    }

    if (type === 'all' || type === 'posts') {
      const { data: posts } = await supabaseServer
        .from('posts')
        .select(`
          *,
          user:profiles(id, username, profile_image)
        `)
        .ilike('caption', `%${query}%`)
        .order('created_at', { ascending: false })
        .limit(20)

      // Normalize media_type → type for frontend
      results.posts = posts?.map(post => ({
        ...post,
        type: post.media_type || 'text',
      })) || []
    }

    if (type === 'all' || type === 'hashtags') {
      const { data: posts } = await supabaseServer
        .from('posts')
        .select('caption')
        .ilike('caption', `%#${query}%`)
        .limit(100)
      
      // Extract unique hashtags
      const hashtags = new Set<string>()
      posts?.forEach(post => {
        const matches = post.caption?.match(/#[\w]+/g)
        matches?.forEach(tag => {
          if (tag.toLowerCase().includes(query.toLowerCase())) {
            hashtags.add(tag)
          }
        })
      })
      results.hashtags = Array.from(hashtags).slice(0, 20)
    }

    return NextResponse.json({ results })
  } catch (error) {
    console.error('Search error:', error)
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}
