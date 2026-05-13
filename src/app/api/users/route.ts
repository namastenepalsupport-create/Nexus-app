import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// GET user profile or list of users
export async function GET(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
    const searchParams = req.nextUrl.searchParams
    const userId = searchParams.get('userId')
    const username = searchParams.get('username')
    const currentUserId = searchParams.get('currentUserId')

    if (userId) {
      // Get specific user
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })

      // Check if current user follows this user
      let isFollowing = false
      if (currentUserId && currentUserId !== userId) {
        const { data: follow } = await supabase
          .from('follows')
          .select('id')
          .eq('follower_id', currentUserId)
          .eq('following_id', userId)
          .single()
        isFollowing = !!follow
      }

      // Get user's posts count
      const { count: postsCount } = await supabase
        .from('posts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)

      return NextResponse.json({ profile: { ...profile, is_following: isFollowing, posts_count: postsCount || 0 } })
    }

    if (username) {
      // Search by username
      const { data: users, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', `%${username}%`)
        .limit(20)

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ users })
    }

    // Get all users (for admin)
    const { data: users, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    return NextResponse.json({ users })
  } catch (error) {
    console.error('Get users error:', error)
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 })
  }
}

// PUT update profile
export async function PUT(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
    const { userId, username, bio, profile_image } = await req.json()

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    const updates: any = {}
    if (username !== undefined) updates.username = username
    if (bio !== undefined) updates.bio = bio
    if (profile_image !== undefined) updates.profile_image = profile_image

    const { data: profile, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    return NextResponse.json({ profile })
  } catch (error) {
    console.error('Update profile error:', error)
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
  }
}

// DELETE user account
export async function DELETE(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
    const { userId } = await req.json()

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    // Delete user (cascades to all related data)
    const { error } = await supabase.auth.admin.deleteUser(userId)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    return NextResponse.json({ message: 'Account deleted successfully' })
  } catch (error) {
    console.error('Delete account error:', error)
    return NextResponse.json({ error: 'Failed to delete account' }, { status: 500 })
  }
}
