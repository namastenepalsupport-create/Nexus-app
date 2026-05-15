import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

// GET admin stats
export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const [usersRes, postsRes, commentsRes, messagesRes] = await Promise.all([
      supabaseServer.from('profiles').select('*', { count: 'exact', head: true }),
      supabaseServer.from('posts').select('*', { count: 'exact', head: true }),
      supabaseServer.from('comments').select('*', { count: 'exact', head: true }),
      supabaseServer.from('messages').select('*', { count: 'exact', head: true }),
    ])

    // Get recent posts
    const { data: recentPosts } = await supabaseServer
      .from('posts')
      .select(`
        *,
        user:profiles(id, username, profile_image)
      `)
      .order('created_at', { ascending: false })
      .limit(10)

    // Get recent users
    const { data: recentUsers } = await supabaseServer
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10)

    return NextResponse.json({
      stats: {
        totalUsers: usersRes.count || 0,
        totalPosts: postsRes.count || 0,
        totalComments: commentsRes.count || 0,
        totalMessages: messagesRes.count || 0,
      },
      recentPosts: recentPosts || [],
      recentUsers: recentUsers || [],
    })
  } catch (error) {
    console.error('Admin stats error:', error)
    return NextResponse.json({ error: 'Failed to fetch admin stats' }, { status: 500 })
  }
}

// DELETE - admin delete post/user
export async function DELETE(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { type, id } = await req.json()

    if (!type || !id) {
      return NextResponse.json({ error: 'Type and ID are required' }, { status: 400 })
    }

    if (type === 'post') {
      const { error } = await supabaseServer.from('posts').delete().eq('id', id)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    } else if (type === 'user') {
      const { error } = await supabaseServer.auth.admin.deleteUser(id)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ message: `${type} deleted successfully` })
  } catch (error) {
    console.error('Admin delete error:', error)
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 })
  }
}
