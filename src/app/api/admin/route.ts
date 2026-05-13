import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// GET admin stats
export async function GET(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)

    const [usersRes, postsRes, commentsRes, messagesRes] = await Promise.all([
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
      supabase.from('posts').select('*', { count: 'exact', head: true }),
      supabase.from('comments').select('*', { count: 'exact', head: true }),
      supabase.from('messages').select('*', { count: 'exact', head: true }),
    ])

    // Get recent posts
    const { data: recentPosts } = await supabase
      .from('posts')
      .select(`
        *,
        user:profiles(id, username, profile_image)
      `)
      .order('created_at', { ascending: false })
      .limit(10)

    // Get recent users
    const { data: recentUsers } = await supabase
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
    const supabase = createClient(supabaseUrl, serviceKey)
    const { type, id } = await req.json()

    if (!type || !id) {
      return NextResponse.json({ error: 'Type and ID are required' }, { status: 400 })
    }

    if (type === 'post') {
      const { error } = await supabase.from('posts').delete().eq('id', id)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    } else if (type === 'user') {
      const { error } = await supabase.auth.admin.deleteUser(id)
      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ message: `${type} deleted successfully` })
  } catch (error) {
    console.error('Admin delete error:', error)
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 })
  }
}
