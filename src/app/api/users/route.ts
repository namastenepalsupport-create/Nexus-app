import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

// GET user profile or list of users
export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const searchParams = req.nextUrl.searchParams
    const userId = searchParams.get('userId')
    const username = searchParams.get('username')
    const currentUserId = searchParams.get('currentUserId')

    if (userId) {
      // Get specific user
      const { data: profile, error } = await supabaseServer
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })

      // Check if current user follows this user
      let isFollowing = false
      if (currentUserId && currentUserId !== userId) {
        const { data: follow } = await supabaseServer
          .from('follows')
          .select('id')
          .eq('follower_id', currentUserId)
          .eq('following_id', userId)
          .single()
        isFollowing = !!follow
      }

      // Get user's posts count
      const { count: postsCount } = await supabaseServer
        .from('posts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)

      return NextResponse.json({ profile: { ...profile, is_following: isFollowing, posts_count: postsCount || 0 } })
    }

    if (username) {
      // Search by username
      const { data: users, error } = await supabaseServer
        .from('profiles')
        .select('*')
        .ilike('username', `%${username}%`)
        .limit(20)

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ users })
    }

    // Get all users (for admin)
    const { data: users, error } = await supabaseServer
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
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { userId, username, bio, profile_image, full_name, website, phone, gender, is_private } = await req.json()

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    const updates: Record<string, unknown> = {}
    if (username !== undefined) updates.username = username
    if (bio !== undefined) updates.bio = bio
    if (profile_image !== undefined) updates.profile_image = profile_image
    if (full_name !== undefined) updates.full_name = full_name
    if (website !== undefined) updates.website = website
    if (phone !== undefined) updates.phone = phone
    if (gender !== undefined) updates.gender = gender
    if (is_private !== undefined) updates.is_private = is_private

    if (Object.keys(updates).length > 0) {
      updates.updated_at = new Date().toISOString()
    }

    const { data: profile, error } = await supabaseServer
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
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { userId } = await req.json()

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    // Delete user (cascades to all related data)
    const { error } = await supabaseServer.auth.admin.deleteUser(userId)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    return NextResponse.json({ message: 'Account deleted successfully' })
  } catch (error) {
    console.error('Delete account error:', error)
    return NextResponse.json({ error: 'Failed to delete account' }, { status: 500 })
  }
}
