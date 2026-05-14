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
      // Unfollow - the on_follow_change trigger will auto-decrement counters
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', follower_id)
        .eq('following_id', following_id)

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })

      // Also manually update counts as fallback (in case trigger isn't set up)
      const { data: followerProfile } = await supabase
        .from('profiles')
        .select('following_count')
        .eq('id', follower_id)
        .single()
      if (followerProfile) {
        await supabase
          .from('profiles')
          .update({ following_count: Math.max(0, (followerProfile.following_count || 0) - 1) })
          .eq('id', follower_id)
      }
      const { data: followingProfile } = await supabase
        .from('profiles')
        .select('followers_count')
        .eq('id', following_id)
        .single()
      if (followingProfile) {
        await supabase
          .from('profiles')
          .update({ followers_count: Math.max(0, (followingProfile.followers_count || 0) - 1) })
          .eq('id', following_id)
      }

      // Delete the follow notification since the user unfollowed
      await supabase
        .from('notifications')
        .delete()
        .eq('user_id', following_id)
        .eq('actor_id', follower_id)
        .eq('type', 'follow')

      return NextResponse.json({ following: false })
    } else {
      // Follow - the on_follow_change trigger will auto-increment counters
      const { error } = await supabase
        .from('follows')
        .insert({ follower_id, following_id })

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })

      // Also manually update counts as fallback
      const { data: followerProfile } = await supabase
        .from('profiles')
        .select('following_count')
        .eq('id', follower_id)
        .single()
      if (followerProfile) {
        await supabase
          .from('profiles')
          .update({ following_count: (followerProfile.following_count || 0) + 1 })
          .eq('id', follower_id)
      }
      const { data: followingProfile } = await supabase
        .from('profiles')
        .select('followers_count')
        .eq('id', following_id)
        .single()
      if (followingProfile) {
        await supabase
          .from('profiles')
          .update({ followers_count: (followingProfile.followers_count || 0) + 1 })
          .eq('id', following_id)
      }

      // Create or update follow notification (upsert to prevent duplicates)
      // Check if a follow notification from this actor already exists
      const { data: existingNotif } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', following_id)
        .eq('actor_id', follower_id)
        .eq('type', 'follow')
        .maybeSingle()

      if (existingNotif) {
        // Update existing notification to re-notify and reset read status
        await supabase
          .from('notifications')
          .update({ read: false, created_at: new Date().toISOString() })
          .eq('id', existingNotif.id)
      } else {
        // Create new follow notification
        await supabase.from('notifications').insert({
          user_id: following_id,
          type: 'follow',
          reference_id: null,
          actor_id: follower_id,
        })
      }

      return NextResponse.json({ following: true })
    }
  } catch (error) {
    console.error('Toggle follow error:', error)
    return NextResponse.json({ error: 'Failed to toggle follow' }, { status: 500 })
  }
}
