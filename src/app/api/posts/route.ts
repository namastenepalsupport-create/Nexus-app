import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

// GET /api/posts - Get feed posts
export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ posts: [] })
    }

    const searchParams = req.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '0')
    const limit = parseInt(searchParams.get('limit') || '10')
    const userId = searchParams.get('userId')
    const mediaType = searchParams.get('type') // frontend sends ?type=video

    let query = supabaseServer
      .from('posts')
      .select(`
        *,
        user:profiles(id, username, profile_image, bio),
        likes(user_id)
      `)
      .order('created_at', { ascending: false })
      .range(page * limit, (page + 1) * limit - 1)

    // Filter by media_type (database column is media_type, not type)
    if (mediaType) {
      query = query.eq('media_type', mediaType)
    }

    const { data: posts, error } = await query

    if (error) {
      // Return empty array if table doesn't exist yet
      if (error.message?.includes('does not exist') || error.code === '42P01') {
        return NextResponse.json({ posts: [], setup_needed: true })
      }
      return NextResponse.json({ posts: [] })
    }

    // Transform posts to include is_liked flag and normalize media_type → type for frontend
    const transformedPosts = posts?.map(post => ({
      ...post,
      type: post.media_type || 'text', // normalize for frontend compatibility
      is_liked: userId ? post.likes?.some((like: any) => like.user_id === userId) : false,
      likes: undefined,
    })) || []

    return NextResponse.json({ posts: transformedPosts })
  } catch (error) {
    console.error('Get posts error:', error)
    return NextResponse.json({ error: 'Failed to fetch posts' }, { status: 500 })
  }
}

// POST /api/posts - Create a new post
export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { user_id, media_url, caption, type, music_video_id, music_title, music_artist, location } = await req.json()

    if (!user_id) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    const insertData: Record<string, any> = {
      user_id,
      media_url,
      caption,
      media_type: type || 'text', // database column is media_type
      location: location || null,
    }

    // Only add music fields if they exist (columns may not exist yet in DB)
    if (music_video_id) insertData.music_video_id = music_video_id
    if (music_title) insertData.music_title = music_title
    if (music_artist) insertData.music_artist = music_artist

    const { data: post, error } = await supabaseServer
      .from('posts')
      .insert(insertData)
      .select(`
        *,
        user:profiles(id, username, profile_image)
      `)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // Update posts_count on the profile
    await supabaseServer.rpc('increment_posts_count', { user_id_input: user_id }).catch(() => {
      // Fallback: manually increment if RPC doesn't exist
      supabaseServer
        .from('profiles')
        .update({ posts_count: (await supabaseServer.from('profiles').select('posts_count').eq('id', user_id).single()).data?.posts_count + 1 })
        .eq('id', user_id)
        .catch(() => {})
    })

    return NextResponse.json({ post })
  } catch (error) {
    console.error('Create post error:', error)
    return NextResponse.json({ error: 'Failed to create post' }, { status: 500 })
  }
}

// DELETE /api/posts - Delete a post
export async function DELETE(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { postId, userId } = await req.json()

    if (!postId || !userId) {
      return NextResponse.json({ error: 'Post ID and User ID are required' }, { status: 400 })
    }

    const { error } = await supabaseServer
      .from('posts')
      .delete()
      .eq('id', postId)
      .eq('user_id', userId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ message: 'Post deleted' })
  } catch (error) {
    console.error('Delete post error:', error)
    return NextResponse.json({ error: 'Failed to delete post' }, { status: 500 })
  }
}
