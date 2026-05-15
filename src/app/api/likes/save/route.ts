import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { user_id, post_id } = await req.json()

    if (!user_id || !post_id) {
      return NextResponse.json({ error: 'User ID and Post ID are required' }, { status: 400 })
    }

    const { data: existing } = await supabaseServer
      .from('saved_posts')
      .select('id')
      .eq('user_id', user_id)
      .eq('post_id', post_id)
      .single()

    if (existing) {
      const { error } = await supabaseServer
        .from('saved_posts')
        .delete()
        .eq('user_id', user_id)
        .eq('post_id', post_id)

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ saved: false })
    } else {
      const { error } = await supabaseServer
        .from('saved_posts')
        .insert({ user_id, post_id })

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })
      return NextResponse.json({ saved: true })
    }
  } catch (error) {
    console.error('Toggle save error:', error)
    return NextResponse.json({ error: 'Failed to toggle save' }, { status: 500 })
  }
}
