import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
    const { follower_id, following_id } = await req.json()

    if (!follower_id || !following_id) {
      return NextResponse.json({ error: 'Both user IDs are required' }, { status: 400 })
    }

    if (follower_id === following_id) {
      return NextResponse.json({ error: 'Cannot follow yourself' }, { status: 400 })
    }

    const { data: existing } = await supabase
      .from('follows')
      .select('id')
      .eq('follower_id', follower_id)
      .eq('following_id', following_id)
      .single()

    if (existing) {
      // Unfollow
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', follower_id)
        .eq('following_id', following_id)

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ following: false })
    } else {
      // Follow
      const { error } = await supabase
        .from('follows')
        .insert({ follower_id, following_id })

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })

      // Create notification
      await supabase.from('notifications').insert({
        user_id: following_id,
        type: 'follow',
        reference_id: null,
        actor_id: follower_id,
      })

      return NextResponse.json({ following: true })
    }
  } catch (error) {
    console.error('Toggle follow error:', error)
    return NextResponse.json({ error: 'Failed to toggle follow' }, { status: 500 })
  }
}
