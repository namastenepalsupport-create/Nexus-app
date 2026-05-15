import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const searchParams = req.nextUrl.searchParams
    const userId = searchParams.get('userId')
    const currentUserId = searchParams.get('currentUserId')
    const page = parseInt(searchParams.get('page') || '0')
    const limit = parseInt(searchParams.get('limit') || '12')

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    const { data: posts, error } = await supabaseServer
      .from('posts')
      .select(`
        *,
        user:profiles(id, username, profile_image)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(page * limit, (page + 1) * limit - 1)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    // Check likes for current user and normalize media_type → type
    const transformedPosts = posts?.map(async post => {
      let is_liked = false
      if (currentUserId) {
        const { data: like } = await supabaseServer
          .from('likes')
          .select('id')
          .eq('post_id', post.id)
          .eq('user_id', currentUserId)
          .single()
        is_liked = !!like
      }
      return { ...post, type: post.media_type || 'text', is_liked }
    })

    const resolvedPosts = transformedPosts ? await Promise.all(transformedPosts) : []

    return NextResponse.json({ posts: resolvedPosts })
  } catch (error) {
    console.error('Get user posts error:', error)
    return NextResponse.json({ error: 'Failed to fetch user posts' }, { status: 500 })
  }
}
