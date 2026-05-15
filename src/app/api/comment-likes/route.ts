import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

// POST /api/comment-likes - Toggle comment like
export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { user_id, comment_id } = await req.json()

    if (!user_id || !comment_id) {
      return NextResponse.json({ error: 'User ID and Comment ID are required' }, { status: 400 })
    }

    // Check if already liked - try comment_likes table first
    const { data: existing, error: fetchError } = await supabaseServer
      .from('comment_likes')
      .select('id')
      .eq('user_id', user_id)
      .eq('comment_id', comment_id)
      .single()

    if (fetchError && !fetchError.message?.includes('No rows') && fetchError.code !== 'PGRST116') {
      // Table might not exist yet
      if (fetchError.message?.includes('does not exist') || fetchError.code === '42P01') {
        console.log('comment_likes table does not exist yet')
        return NextResponse.json({ liked: false, setup_needed: true })
      }
    }

    if (existing) {
      // Unlike
      const { error } = await supabaseServer
        .from('comment_likes')
        .delete()
        .eq('user_id', user_id)
        .eq('comment_id', comment_id)

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      return NextResponse.json({ liked: false })
    } else {
      // Like
      const { error } = await supabaseServer
        .from('comment_likes')
        .insert({ user_id, comment_id })

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      return NextResponse.json({ liked: true })
    }
  } catch (error) {
    console.error('Toggle comment like error:', error)
    return NextResponse.json({ error: 'Failed to toggle comment like' }, { status: 500 })
  }
}
