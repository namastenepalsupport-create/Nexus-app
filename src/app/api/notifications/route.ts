import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'
import { createNotification } from '@/lib/create-notification'

// GET notifications
export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ notifications: [], unread_count: 0 })
    }

    const searchParams = req.nextUrl.searchParams
    const userId = searchParams.get('userId')

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    let { data: notifications, error } = await supabaseServer
      .from('notifications')
      .select(`
        *,
        actor:profiles!notifications_actor_id_fkey(id, username, profile_image)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    // Deduplicate follow notifications: keep only the latest per actor,
    // and only if the follow relationship still exists
    if (notifications && notifications.length > 0) {
      const followNotifs = notifications.filter(n => n.type === 'follow')
      const otherNotifs = notifications.filter(n => n.type !== 'follow')

      if (followNotifs.length > 0) {
        // Group follow notifications by actor_id, keep only the latest per actor
        const latestFollowByActor = new Map<string, typeof notifications[0]>()
        for (const n of followNotifs) {
          const existing = latestFollowByActor.get(n.actor_id)
          if (!existing || new Date(n.created_at) > new Date(existing.created_at)) {
            latestFollowByActor.set(n.actor_id, n)
          }
        }

        // Check which follow relationships still exist
        const actorIds = Array.from(latestFollowByActor.keys())
        if (actorIds.length > 0) {
          const { data: activeFollows } = await supabaseServer
            .from('follows')
            .select('follower_id')
            .eq('following_id', userId)
            .in('follower_id', actorIds)

          const activeFollowerIds = new Set(activeFollows?.map(f => f.follower_id) || [])

          // Only include follow notifications where the relationship still exists
          const validFollowNotifs = Array.from(latestFollowByActor.values()).filter(
            n => activeFollowerIds.has(n.actor_id)
          )

          notifications = [...otherNotifs, ...validFollowNotifs]
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        } else {
          notifications = otherNotifs
        }
      }
    }

    // Also return unread count
    const unreadCount = notifications?.filter(n => !n.read).length || 0

    return NextResponse.json({ notifications, unread_count: unreadCount })
  } catch (error) {
    console.error('Get notifications error:', error)
    return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 })
  }
}

// POST create notification (with 24-hour dedup)
export async function POST(req: NextRequest) {
  try {
    const { user_id, actor_id, type, reference_id } = await req.json()

    if (!user_id || !actor_id || !type) {
      return NextResponse.json(
        { error: 'user_id, actor_id, and type are required' },
        { status: 400 }
      )
    }

    const validTypes = ['like', 'comment', 'follow', 'message']
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: `type must be one of: ${validTypes.join(', ')}` },
        { status: 400 }
      )
    }

    const result = await createNotification({ user_id, actor_id, type, reference_id: reference_id ?? null })

    if (!result) {
      return NextResponse.json(
        { error: 'Failed to create notification' },
        { status: 400 }
      )
    }

    return NextResponse.json({ notification: result })
  } catch (error) {
    console.error('Create notification error:', error)
    return NextResponse.json({ error: 'Failed to create notification' }, { status: 500 })
  }
}

// PUT mark as read
export async function PUT(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { userId, notificationId, markAll } = await req.json()

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    if (markAll) {
      const { error } = await supabaseServer
        .from('notifications')
        .update({ read: true })
        .eq('user_id', userId)
        .eq('read', false)

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    } else if (notificationId) {
      const { error } = await supabaseServer
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId)
        .eq('user_id', userId)

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ message: 'Notifications updated' })
  } catch (error) {
    console.error('Update notifications error:', error)
    return NextResponse.json({ error: 'Failed to update notifications' }, { status: 500 })
  }
}
