import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'
import { createNotification } from '@/lib/create-notification'

// GET comments for a post, or replies for a specific comment
export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ comments: [] })
    }

    const searchParams = req.nextUrl.searchParams
    const postId = searchParams.get('postId')
    const parentId = searchParams.get('parent_id')

    if (!postId) {
      return NextResponse.json({ error: 'Post ID is required' }, { status: 400 })
    }

    let query = supabaseServer
      .from('comments')
      .select(`
        *,
        user:profiles(id, username, profile_image)
      `)
      .eq('post_id', postId)

    // If parent_id is provided, fetch replies for that comment
    if (parentId) {
      query = query.eq('parent_id', parentId)
    } else {
      // Fetch only top-level comments (no parent)
      query = query.is('parent_id', null)
    }

    query = query.order('created_at', { ascending: true })

    const { data: comments, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // For top-level comments, also fetch reply counts
    if (!parentId && comments && comments.length > 0) {
      const commentIds = comments.map((c: { id: string }) => c.id)
      const { data: replyCounts } = await supabaseServer
        .from('comments')
        .select('parent_id')
        .in('parent_id', commentIds)

      // Build reply count map
      const countMap: Record<string, number> = {}
      if (replyCounts) {
        for (const r of replyCounts) {
          const pid = r.parent_id as string
          countMap[pid] = (countMap[pid] || 0) + 1
        }
      }

      // Attach reply counts to comments
      const commentsWithCounts = comments.map((c: { id: string; [key: string]: unknown }) => ({
        ...c,
        reply_count: countMap[c.id] || 0,
      }))

      return NextResponse.json({ comments: commentsWithCounts })
    }

    return NextResponse.json({ comments })
  } catch (error) {
    console.error('Get comments error:', error)
    return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 })
  }
}

// POST create a comment or reply
export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { post_id, user_id, comment_text, parent_id } = await req.json()

    if (!post_id || !user_id || !comment_text) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 })
    }

    const insertData: Record<string, unknown> = { post_id, user_id, comment_text }
    if (parent_id) {
      insertData.parent_id = parent_id
    }

    const { data: comment, error } = await supabaseServer
      .from('comments')
      .insert(insertData)
      .select(`
        *,
        user:profiles(id, username, profile_image)
      `)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // Create notification for post owner (for top-level comments)
    if (!parent_id) {
      const { data: post } = await supabaseServer
        .from('posts')
        .select('user_id')
        .eq('id', post_id)
        .single()

      if (post && post.user_id !== user_id) {
        await createNotification({
          user_id: post.user_id,
          type: 'comment',
          reference_id: post_id,
          actor_id: user_id,
        })
      }
    } else {
      // Create notification for parent comment owner (for replies)
      const { data: parentComment } = await supabaseServer
        .from('comments')
        .select('user_id')
        .eq('id', parent_id)
        .single()

      if (parentComment && parentComment.user_id !== user_id) {
        await createNotification({
          user_id: parentComment.user_id,
          type: 'comment',
          reference_id: post_id,
          actor_id: user_id,
        })
      }
    }

    return NextResponse.json({ comment })
  } catch (error) {
    console.error('Create comment error:', error)
    return NextResponse.json({ error: 'Failed to create comment' }, { status: 500 })
  }
}

// PUT edit a comment
export async function PUT(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { comment_id, user_id, comment_text } = await req.json()

    if (!comment_id || !user_id || !comment_text) {
      return NextResponse.json({ error: 'comment_id, user_id, and comment_text are required' }, { status: 400 })
    }

    // Verify ownership
    const { data: existing, error: fetchError } = await supabaseServer
      .from('comments')
      .select('user_id')
      .eq('id', comment_id)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Comment not found' }, { status: 404 })
    }

    if (existing.user_id !== user_id) {
      return NextResponse.json({ error: 'You can only edit your own comments' }, { status: 403 })
    }

    const { data: comment, error } = await supabaseServer
      .from('comments')
      .update({ comment_text })
      .eq('id', comment_id)
      .select(`
        *,
        user:profiles(id, username, profile_image)
      `)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ comment })
  } catch (error) {
    console.error('Edit comment error:', error)
    return NextResponse.json({ error: 'Failed to edit comment' }, { status: 500 })
  }
}

// DELETE a comment
export async function DELETE(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { comment_id, user_id } = await req.json()

    if (!comment_id || !user_id) {
      return NextResponse.json({ error: 'comment_id and user_id are required' }, { status: 400 })
    }

    // Verify ownership
    const { data: existing, error: fetchError } = await supabaseServer
      .from('comments')
      .select('user_id, post_id')
      .eq('id', comment_id)
      .single()

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Comment not found' }, { status: 404 })
    }

    if (existing.user_id !== user_id) {
      return NextResponse.json({ error: 'You can only delete your own comments' }, { status: 403 })
    }

    const { error } = await supabaseServer
      .from('comments')
      .delete()
      .eq('id', comment_id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete comment error:', error)
    return NextResponse.json({ error: 'Failed to delete comment' }, { status: 500 })
  }
}
