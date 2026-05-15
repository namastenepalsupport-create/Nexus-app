import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

type ColumnMigration = { table: string; name: string; definition: string }

/**
 * POST /api/migrate
 * Adds missing columns to database tables.
 * This is called automatically by the messages API, but can also be called manually.
 */
export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
    const results: Record<string, { success: boolean; message: string }> = {}

    // All missing columns that need to be added
    const columnsToAdd: ColumnMigration[] = [
      // messages table
      { table: 'messages', name: 'duration', definition: 'INTEGER DEFAULT 0' },
      { table: 'messages', name: 'media_url', definition: 'TEXT' },
      { table: 'messages', name: 'message_type', definition: "TEXT DEFAULT 'text'" },
      { table: 'messages', name: 'is_deleted', definition: 'BOOLEAN DEFAULT FALSE' },
      { table: 'messages', name: 'is_edited', definition: 'BOOLEAN DEFAULT FALSE' },
      { table: 'messages', name: 'reply_to', definition: 'UUID REFERENCES public.messages(id) ON DELETE SET NULL' },
      // story_views table
      { table: 'story_views', name: 'viewed_at', definition: 'TIMESTAMPTZ DEFAULT NOW()' },
      // comments table — parent_id for threaded replies
      { table: 'comments', name: 'parent_id', definition: 'UUID REFERENCES public.comments(id) ON DELETE CASCADE' },
    ]

    for (const col of columnsToAdd) {
      // Check if column exists by trying to select it
      const { error: checkError } = await supabaseServer
        .from(col.table)
        .select(col.name)
        .limit(1)

      const isMissing = checkError && checkError.message && (
        checkError.message.includes('Could not find') ||
        (checkError.message.includes('column') && checkError.message.includes('does not exist'))
      )

      if (!isMissing) {
        results[`${col.table}.${col.name}`] = { success: true, message: 'Column already exists' }
        continue
      }

      // Try adding via exec_sql RPC
      try {
        const { error: rpcError } = await supabaseServer.rpc('exec_sql', {
          sql: `ALTER TABLE public.${col.table} ADD COLUMN IF NOT EXISTS ${col.name} ${col.definition};`
        })
        if (!rpcError) {
          results[`${col.table}.${col.name}`] = { success: true, message: 'Added via RPC' }
          continue
        }
      } catch {
        // RPC doesn't exist
      }

      // Try Supabase Management API
      try {
        const projectRef = supabaseUrl.replace('https://', '').replace('.supabase.co', '')
        const managementUrl = `https://api.supabase.com/v1/projects/${projectRef}/database/query`

        const response = await fetch(managementUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${serviceKey}`,
          },
          body: JSON.stringify({
            query: `ALTER TABLE public.${col.table} ADD COLUMN IF NOT EXISTS ${col.name} ${col.definition};`
          }),
        })

        if (response.ok) {
          results[`${col.table}.${col.name}`] = { success: true, message: 'Added via Management API' }
        } else {
          const body = await response.text()
          results[`${col.table}.${col.name}`] = {
            success: false,
            message: `Management API failed (${response.status}): ${body.slice(0, 200)}`
          }
        }
      } catch (err: unknown) {
        results[`${col.table}.${col.name}`] = {
          success: false,
          message: `Failed: ${err instanceof Error ? err.message : 'Unknown error'}`
        }
      }
    }

    // Also update the message_type CHECK constraint to include new types
    try {
      await supabaseServer.rpc('exec_sql', {
        sql: `ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_message_type_check;
              ALTER TABLE public.messages ADD CONSTRAINT messages_message_type_check 
              CHECK (message_type IN ('text', 'image', 'video', 'voice', 'post_share', 'story_share', 'link', 'call_audio', 'call_video', 'story_reply'));`
      }).catch(() => {})
    } catch {
      // Ignore
    }

    return NextResponse.json({ results })
  } catch (error) {
    console.error('Migration error:', error)
    return NextResponse.json({ error: 'Migration failed' }, { status: 500 })
  }
}

// GET /api/migrate — check which columns are missing
export async function GET() {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const columns: ColumnMigration[] = [
      { table: 'messages', name: 'duration', definition: '' },
      { table: 'messages', name: 'media_url', definition: '' },
      { table: 'messages', name: 'message_type', definition: '' },
      { table: 'messages', name: 'is_deleted', definition: '' },
      { table: 'messages', name: 'is_edited', definition: '' },
      { table: 'messages', name: 'reply_to', definition: '' },
      { table: 'story_views', name: 'viewed_at', definition: '' },
      { table: 'comments', name: 'parent_id', definition: '' },
    ]
    const status: Record<string, boolean> = {}

    for (const col of columns) {
      const { error } = await supabaseServer.from(col.table).select(col.name).limit(1)
      const isMissing = error && error.message && (
        error.message.includes('Could not find') ||
        (error.message.includes('column') && error.message.includes('does not exist'))
      )
      status[`${col.table}.${col.name}`] = !isMissing
    }

    return NextResponse.json({ columns: status })
  } catch (error) {
    console.error('Migration check error:', error)
    return NextResponse.json({ error: 'Check failed' }, { status: 500 })
  }
}
