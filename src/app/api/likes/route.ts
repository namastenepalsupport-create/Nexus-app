import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'
import { createNotification } from '@/lib/create-notification'

// POST toggle like
export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { user_id, post_id } = await req.json()

    if (!user_id || !post_id) {
      return NextResponse.json({ error: 'User ID and Post ID are required' }, { status: 400 })
    }

    // Check if already liked
    const { data: existing } = await supabaseServer
      .from('likes')
      .select('id')
      .eq('user_id', user_id)
      .eq('post_id', post_id)
      .single()

    if (existing) {
      // Unlike
      const { error } = await supabaseServer
        .from('likes')
        .delete()
        .eq('user_id', user_id)
        .eq('post_id', post_id)

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      return NextResponse.json({ liked: false })
    } else {
      // Like
      const { error } = await supabaseServer
        .from('likes')
        .insert({ user_id, post_id })

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      // Create notification
      const { data: post } = await supabaseServer
        .from('posts')
        .select('user_id')
        .eq('id', post_id)
        .single()

      if (post && post.user_id !== user_id) {
        await createNotification({
          user_id: post.user_id,
          type: 'like',
          reference_id: post_id,
          actor_id: user_id,
        })
      }

      return NextResponse.json({ liked: true })
    }
  } catch (error) {
    console.error('Toggle like error:', error)
    return NextResponse.json({ error: 'Failed to toggle like' }, { status: 500 })
  }
}
