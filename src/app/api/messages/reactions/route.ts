import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

// GET /api/messages/reactions?messageId=...
export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const messageId = req.nextUrl.searchParams.get('messageId')

    if (!messageId) {
      return NextResponse.json(
        { error: 'messageId query parameter is required' },
        { status: 400 }
      )
    }

    const { data: reactions, error } = await supabaseServer
      .from('message_reactions')
      .select('id, message_id, user_id, emoji, created_at, user:profiles(id, username, profile_image)')
      .eq('message_id', messageId)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Fetch reactions error:', error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // Normalize the user field — Supabase may return it as an array from a join
    const normalized = (reactions || []).map((r: Record<string, unknown>) => {
      const user = Array.isArray(r.user) ? r.user[0] : r.user
      return { ...r, user }
    })

    return NextResponse.json({ reactions: normalized })
  } catch (error) {
    console.error('GET reactions error:', error)
    return NextResponse.json({ error: 'Failed to fetch reactions' }, { status: 500 })
  }
}

// POST /api/messages/reactions  { message_id, user_id, emoji }
export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { message_id, user_id, emoji } = await req.json()

    if (!message_id || !user_id || !emoji) {
      return NextResponse.json(
        { error: 'message_id, user_id, and emoji are required' },
        { status: 400 }
      )
    }

    // Check if the user already reacted with this emoji on this message
    const { data: existing, error: fetchError } = await supabaseServer
      .from('message_reactions')
      .select('id')
      .eq('message_id', message_id)
      .eq('user_id', user_id)
      .eq('emoji', emoji)
      .single()

    if (fetchError && fetchError.code !== 'PGRST116') {
      // PGRST116 = no rows returned, which is fine
      console.error('Check existing reaction error:', fetchError)
      return NextResponse.json({ error: fetchError.message }, { status: 400 })
    }

    if (existing) {
      // Toggle off — delete the reaction
      const { error: deleteError } = await supabaseServer
        .from('message_reactions')
        .delete()
        .eq('id', existing.id)

      if (deleteError) {
        console.error('Delete reaction error:', deleteError)
        return NextResponse.json({ error: deleteError.message }, { status: 400 })
      }

      return NextResponse.json({ removed: true })
    }

    // Insert the new reaction
    const { data: inserted, error: insertError } = await supabaseServer
      .from('message_reactions')
      .insert({ message_id, user_id, emoji })
      .select('id, message_id, user_id, emoji, created_at')
      .single()

    if (insertError) {
      console.error('Insert reaction error:', insertError)
      return NextResponse.json({ error: insertError.message }, { status: 400 })
    }

    // Fetch the user profile for the response
    const { data: profile, error: profileError } = await supabaseServer
      .from('profiles')
      .select('id, username, profile_image')
      .eq('id', user_id)
      .single()

    if (profileError) {
      console.error('Fetch profile for reaction error:', profileError)
    }

    return NextResponse.json({
      reaction: {
        ...inserted,
        user: profile || { id: user_id, username: null, profile_image: null },
      },
    })
  } catch (error) {
    console.error('POST reaction error:', error)
    return NextResponse.json({ error: 'Failed to toggle reaction' }, { status: 500 })
  }
}
