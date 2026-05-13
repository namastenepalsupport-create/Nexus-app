import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

export async function GET(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
    const searchParams = req.nextUrl.searchParams
    const postId = searchParams.get('postId')
    const userId = searchParams.get('userId')

    if (!postId) {
      return NextResponse.json({ error: 'Post ID is required' }, { status: 400 })
    }

    const { data: post, error } = await supabase
      .from('posts')
      .select(`
        *,
        user:profiles(id, username, profile_image, bio)
      `)
      .eq('id', postId)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // Check if user liked/saved
    let isLiked = false
    let isSaved = false

    if (userId) {
      const { data: like } = await supabase
        .from('likes')
        .select('id')
        .eq('post_id', postId)
        .eq('user_id', userId)
        .single()
      isLiked = !!like

      const { data: saved } = await supabase
        .from('saved_posts')
        .select('id')
        .eq('post_id', postId)
        .eq('user_id', userId)
        .single()
      isSaved = !!saved
    }

    return NextResponse.json({ post: { ...post, is_liked: isLiked, is_saved: isSaved } })
  } catch (error) {
    console.error('Get post detail error:', error)
    return NextResponse.json({ error: 'Failed to fetch post' }, { status: 500 })
  }
}
