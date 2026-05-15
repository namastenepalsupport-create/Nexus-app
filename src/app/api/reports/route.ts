import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { post_id, reporter_id, reason } = await req.json()

    if (!post_id) {
      return NextResponse.json({ error: 'Post ID is required' }, { status: 400 })
    }

    // Insert report - if reports table doesn't exist, just acknowledge
    const { error } = await supabaseServer
      .from('reports')
      .insert({
        post_id,
        reporter_id: reporter_id || null,
        reason: reason || 'inappropriate',
        status: 'pending',
      })

    if (error) {
      // Table might not exist, still acknowledge the report
      console.error('Report insert error:', error.message)
    }

    return NextResponse.json({ success: true, message: 'Report submitted' })
  } catch (error) {
    console.error('Report error:', error)
    return NextResponse.json({ error: 'Failed to submit report' }, { status: 500 })
  }
}
