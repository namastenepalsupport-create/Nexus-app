import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

// GET - Fetch active notes with user profiles and reply counts
export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const searchParams = req.nextUrl.searchParams
    const noteId = searchParams.get('noteId')

    // Fetch replies for a specific note
    if (noteId) {
      const { data: replies, error } = await supabaseServer
        .from('note_replies')
        .select('id, note_id, user_id, reply_text, created_at')
        .eq('note_id', noteId)
        .order('created_at', { ascending: true })

      if (error) {
        return NextResponse.json({ replies: [] })
      }

      // Fetch user profiles for replies
      const replyUserIds = [...new Set((replies || []).map((r: any) => r.user_id))]
      const { data: replyUsers } = await supabaseServer
        .from('profiles')
        .select('id, username, profile_image')
        .in('id', replyUserIds)
      const replyUserMap = new Map((replyUsers || []).map((u: any) => [u.id, u]))
      const repliesWithUsers = (replies || []).map((r: any) => ({
        ...r,
        user: replyUserMap.get(r.user_id) || { id: r.user_id },
      }))

      return NextResponse.json({ replies: repliesWithUsers })
    }

    // Fetch active notes (not expired)
    const { data: notes, error } = await supabaseServer
      .from('notes')
      .select('*')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })

    if (error) {
      if (error.message?.includes('does not exist') || error.message?.includes('Could not find') || error.code === '42P01') {
        return NextResponse.json({ notes: [], setup_needed: true })
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    if (!notes || notes.length === 0) {
      return NextResponse.json({ notes: [] })
    }

    // Fetch user profiles for notes
    const noteUserIds = [...new Set(notes.map((n: any) => n.user_id))]
    const { data: noteUsers } = await supabaseServer
      .from('profiles')
      .select('id, username, profile_image')
      .in('id', noteUserIds)
    const noteUserMap = new Map((noteUsers || []).map((u: any) => [u.id, u]))

    // Get reply counts
    const noteIds = notes.map((n: any) => n.id)
    const { data: replyCounts } = await supabaseServer
      .from('note_replies')
      .select('note_id')
      .in('note_id', noteIds)

    const countMap: Record<string, number> = {}
    if (replyCounts) {
      for (const r of replyCounts) {
        const nid = (r as any).note_id
        countMap[nid] = (countMap[nid] || 0) + 1
      }
    }

    const notesWithCounts = notes.map((note: any) => ({
      ...note,
      user: noteUserMap.get(note.user_id) || { id: note.user_id },
      reply_count: countMap[note.id] || 0,
    }))

    return NextResponse.json({ notes: notesWithCounts })
  } catch (error) {
    console.error('Get notes error:', error)
    return NextResponse.json({ notes: [] })
  }
}

// POST - Create a note or reply to a note
export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const body = await req.json()
    const action = body.action

    // --- Reply to a note ---
    if (action === 'reply') {
      const { note_id, user_id, reply_text } = body

      if (!note_id || !user_id || !reply_text) {
        return NextResponse.json({ error: 'Note ID, User ID, and reply text are required' }, { status: 400 })
      }

      const { data: reply, error } = await supabaseServer
        .from('note_replies')
        .insert({ note_id, user_id, reply_text })
        .select('id, note_id, user_id, reply_text, created_at')
        .single()

      if (error) {
        if (error.message?.includes('does not exist') || error.message?.includes('Could not find') || error.code === '42P01') {
          return NextResponse.json({ error: 'Notes table not set up yet. Please run database setup first.', setup_needed: true }, { status: 400 })
        }
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      // Fetch user profile for reply
      const { data: replyUser } = await supabaseServer
        .from('profiles')
        .select('id, username, profile_image')
        .eq('id', user_id)
        .single()
      ;(reply as any).user = replyUser || { id: user_id }

      return NextResponse.json({ reply })
    }

    // --- Create a new note ---
    const {
      user_id,
      content,
      background_color,
      music_title,
      music_artist,
      music_url,
      music_video_id,
      music_thumbnail,
      font_style,
      animation_type,
    } = body

    if (!user_id || !content) {
      return NextResponse.json({ error: 'User ID and content are required' }, { status: 400 })
    }

    const now = new Date()
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()

    const insertData: Record<string, any> = {
      user_id,
      content,
      background_color: background_color || '#000000',
      music_title: music_title || null,
      music_artist: music_artist || null,
      music_url: music_url || null,
      music_video_id: music_video_id || null,
      music_thumbnail: music_thumbnail || null,
      font_style: font_style || 'normal',
      animation_type: animation_type || 'none',
      expires_at: expiresAt,
    }

    const { data: note, error } = await supabaseServer
      .from('notes')
      .insert(insertData)
      .select('*')
      .single()

    if (error) {
      if (error.message?.includes('does not exist') || error.message?.includes('Could not find') || error.code === '42P01') {
        return NextResponse.json({ error: 'Notes table not set up yet. Please run database setup first.', setup_needed: true }, { status: 400 })
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // Fetch user profile
    const { data: noteUser } = await supabaseServer
      .from('profiles')
      .select('id, username, profile_image')
      .eq('id', user_id)
      .single()
    ;(note as any).user = noteUser || { id: user_id }

    return NextResponse.json({ note }, { status: 201 })
  } catch (error) {
    console.error('Post notes error:', error)
    return NextResponse.json({ error: 'Failed to process note request' }, { status: 500 })
  }
}

// DELETE - Delete a note (only own notes)
export async function DELETE(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { note_id, user_id } = await req.json()

    if (!note_id || !user_id) {
      return NextResponse.json({ error: 'Note ID and User ID are required' }, { status: 400 })
    }

    const { error } = await supabaseServer
      .from('notes')
      .delete()
      .eq('id', note_id)
      .eq('user_id', user_id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete note error:', error)
    return NextResponse.json({ error: 'Failed to delete note' }, { status: 500 })
  }
}
