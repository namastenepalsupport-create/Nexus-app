import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'
import { createNotification } from '@/lib/create-notification'

// Track which columns are known to be missing (avoids repeated failing inserts)
let knownMissingColumns: Set<string> = new Set()

/**
 * Check if a column exists in the messages table by doing a test select.
 * Uses the service role key to bypass RLS.
 */
async function checkColumnExists(column: string): Promise<boolean> {
  if (knownMissingColumns.has(column)) return false
  try {
    // Try to select just the column with a limit 0 query
    const { error } = await supabaseServer
      .from('messages')
      .select(column)
      .limit(1)
    // Supabase reports missing columns as "Could not find the 'X' column of 'Y' in the schema cache"
    // or "column X does not exist"
    if (error && error.message && (
      error.message.includes('Could not find') && error.message.includes('column') ||
      error.message.includes('column') && error.message.includes('does not exist')
    )) {
      knownMissingColumns.add(column)
      return false
    }
    // Column exists or other error — assume it exists
    return true
  } catch {
    return true // Assume exists on unexpected errors
  }
}

/**
 * Attempt to add missing columns to the messages table via Supabase Management API.
 * Called from the /api/migrate endpoint.
 */
export async function addMissingMessageColumns(): Promise<{ duration: boolean; media_url: boolean; deleted_for: boolean }> {
  const result = { duration: false, media_url: false, deleted_for: false }

  // Try adding via Supabase Management API
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  const projectRef = supabaseUrl.replace('https://', '').replace('.supabase.co', '')
  const managementUrl = `https://api.supabase.com/v1/projects/${projectRef}/database/query`

  const columnsToAdd: string[] = []
  if (!(await checkColumnExists('duration'))) columnsToAdd.push('duration')
  if (!(await checkColumnExists('media_url'))) columnsToAdd.push('media_url')
  if (!(await checkColumnExists('deleted_for'))) columnsToAdd.push('deleted_for')

  if (columnsToAdd.length === 0) {
    return { duration: true, media_url: true, deleted_for: true }
  }

  // Try using exec_sql RPC first
  for (const col of columnsToAdd) {
    try {
      const colDefs: Record<string, string> = {
        duration: 'INTEGER DEFAULT 0',
        media_url: 'TEXT',
        deleted_for: 'TEXT DEFAULT NULL',
      }
      const colDef = colDefs[col] || 'TEXT'
      await supabaseServer.rpc('exec_sql', {
        sql: `ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS ${col} ${colDef};`
      })
      result[col as keyof typeof result] = true
      knownMissingColumns.delete(col)
    } catch {
      // RPC doesn't exist or failed — try Management API with service key
      try {
        const colDefs: Record<string, string> = {
          duration: 'INTEGER DEFAULT 0',
          media_url: 'TEXT',
          deleted_for: 'TEXT DEFAULT NULL',
        }
        const colDef = colDefs[col] || 'TEXT'
        const response = await fetch(managementUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${serviceKey}`,
          },
          body: JSON.stringify({ query: `ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS ${col} ${colDef};` }),
        })
        if (response.ok) {
          result[col as keyof typeof result] = true
          knownMissingColumns.delete(col)
        }
      } catch {
        // Management API also failed — will need manual migration
      }
    }
  }

  return result
}

// GET conversations list or messages in a conversation
export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const searchParams = req.nextUrl.searchParams
    const userId = searchParams.get('userId')
    const otherUserId = searchParams.get('otherUserId')
    const conversationId = searchParams.get('conversationId')

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    // If otherUserId is provided, get or create a conversation and fetch its messages
    if (otherUserId) {
      // Find existing conversation between these two users
      const { data: userConvos } = await supabaseServer
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', userId)

      const { data: otherConvos } = await supabaseServer
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', otherUserId)

      const userConvoIds = new Set(userConvos?.map(c => c.conversation_id) || [])
      const sharedConvo = otherConvos?.find(c => userConvoIds.has(c.conversation_id))

      let convoId = sharedConvo?.conversation_id

      // If no conversation exists, create one
      if (!convoId) {
        const { data: newConvo, error: convoError } = await supabaseServer
          .from('conversations')
          .insert({ type: 'direct', created_by: userId })
          .select('id')
          .single()

        if (convoError || !newConvo) {
          console.error('Create conversation error:', convoError)
          return NextResponse.json({ error: 'Failed to create conversation' }, { status: 400 })
        }

        convoId = newConvo.id

        // Add both participants
        await supabaseServer.from('conversation_participants').insert([
          { conversation_id: convoId, user_id: userId, role: 'member' },
          { conversation_id: convoId, user_id: otherUserId, role: 'member' },
        ])
      }

      // Build select string based on which columns exist
      const hasDuration = await checkColumnExists('duration')
      const hasMediaUrl = await checkColumnExists('media_url')
      const hasDeletedFor = await checkColumnExists('deleted_for')
      const selectCols = hasDuration && hasMediaUrl && hasDeletedFor
        ? '*'
        : `id, conversation_id, sender_id, message_type, content, is_deleted, is_edited, reply_to, created_at, updated_at${hasMediaUrl ? ', media_url' : ''}${hasDuration ? ', duration' : ''}${hasDeletedFor ? ', deleted_for' : ''}`

      // Fetch messages in this conversation
      const { data: messages, error: msgError } = await supabaseServer
        .from('messages')
        .select(selectCols)
        .eq('conversation_id', convoId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: true })

      if (msgError) {
        console.error('Fetch messages error:', msgError)
        // Fallback: try selecting only core columns
        const { data: fallbackMessages, error: fbError } = await supabaseServer
          .from('messages')
          .select('id, conversation_id, sender_id, message_type, content, created_at')
          .eq('conversation_id', convoId)
          .order('created_at', { ascending: true })

        if (fbError || !fallbackMessages) {
          return NextResponse.json({ messages: [], conversationId: convoId })
        }
        return NextResponse.json({
          messages: fallbackMessages.map(m => ({
            id: m.id,
            sender_id: m.sender_id,
            receiver_id: otherUserId,
            message: m.content,
            seen: true,
            created_at: m.created_at,
            sender: null,
            message_type: m.message_type || 'text',
            media_url: null,
            duration: null,
          })),
          conversationId: convoId,
        })
      }

      // Filter out messages deleted for the current user (deleted_for contains their user ID)
      const filteredMessages = messages?.filter(m => {
        if (!m.deleted_for) return true
        const deletedForIds = m.deleted_for.split(',').map((id: string) => id.trim())
        return !deletedForIds.includes(userId)
      }) || []

      // Get the other user's last_read_at to determine seen status
      const { data: otherParticipant } = await supabaseServer
        .from('conversation_participants')
        .select('last_read_at')
        .eq('conversation_id', convoId)
        .eq('user_id', otherUserId)
        .single()

      const otherLastReadAt = otherParticipant?.last_read_at

      // Fetch sender profiles
      const senderIds = new Set(filteredMessages.map(m => m.sender_id) || [])
      let senderMap = new Map()
      if (senderIds.size > 0) {
        const { data: profiles } = await supabaseServer
          .from('profiles')
          .select('id, username, profile_image')
          .in('id', Array.from(senderIds))
        senderMap = new Map(profiles?.map(p => [p.id, p]) || [])
      }

      // Normalize messages for frontend compatibility
      const enrichedMessages = filteredMessages.map(m => {
        // Determine if the message has been seen by the other user
        // A message is "seen" if the other user's last_read_at >= message created_at
        let seen = false
        if (m.sender_id === userId && otherLastReadAt) {
          seen = new Date(m.created_at) <= new Date(otherLastReadAt)
        } else if (m.sender_id !== userId) {
          // Messages from the other user - we consider them "seen" since we're viewing the chat
          seen = true
        }

        return {
          id: m.id,
          sender_id: m.sender_id,
          receiver_id: otherUserId, // for frontend compatibility
          message: m.content, // map content → message for frontend
          seen,
          created_at: m.created_at,
          sender: senderMap.get(m.sender_id) || null,
          message_type: m.message_type || 'text',
          media_url: m.media_url || null,
          duration: m.duration || null,
        }
      })

      return NextResponse.json({ messages: enrichedMessages, conversationId: convoId })
    }

    // Get user's conversations list
    const { data: participants, error: partError } = await supabaseServer
      .from('conversation_participants')
      .select('conversation_id, last_read_at')
      .eq('user_id', userId)

    if (partError || !participants || participants.length === 0) {
      return NextResponse.json({ conversations: [] })
    }

    const convoIds = participants.map(p => p.conversation_id)

    // Get all other participants for these conversations
    const { data: allParticipants } = await supabaseServer
      .from('conversation_participants')
      .select('conversation_id, user_id')
      .in('conversation_id', convoIds)
      .neq('user_id', userId)

    // Get the other user for each conversation
    const otherUserIds = new Set(allParticipants?.map(p => p.user_id) || [])
    let profileMap = new Map()
    if (otherUserIds.size > 0) {
      const { data: profiles } = await supabaseServer
        .from('profiles')
        .select('id, username, profile_image')
        .in('id', Array.from(otherUserIds))
      profileMap = new Map(profiles?.map(p => [p.id, p]) || [])
    }

    // Map conversation_id → other user
    const convoUserMap = new Map<string, any>()
    allParticipants?.forEach(p => {
      convoUserMap.set(p.conversation_id, profileMap.get(p.user_id) || { id: p.user_id, username: 'Unknown', profile_image: null })
    })

    // Get last message for each conversation
    const { data: lastMessages } = await supabaseServer
      .from('messages')
      .select('conversation_id, content, sender_id, created_at, is_deleted, message_type')
      .in('conversation_id', convoIds)
      .order('created_at', { ascending: false })

    // Build conversations response
    const lastReadMap = new Map(participants.map(p => [p.conversation_id, p.last_read_at]))

    // Count unread: messages created after last_read_at
    const conversations = convoIds.map(cId => {
      const otherUser = convoUserMap.get(cId)
      if (!otherUser) return null

      const convMessages = (lastMessages || []).filter(m => m.conversation_id === cId && !m.is_deleted)
      const lastMsg = convMessages[0]
      const lastReadAt = lastReadMap.get(cId)
      const unreadCount = convMessages.filter(m => {
        if (m.sender_id === userId) return false
        if (!lastReadAt) return true
        return new Date(m.created_at) > new Date(lastReadAt)
      }).length

      return {
        conversation_id: cId,
        user: otherUser,
        lastMessage: lastMsg ? {
          message: lastMsg.content,
          created_at: lastMsg.created_at,
          sender_id: lastMsg.sender_id,
          seen: true,
          message_type: lastMsg.message_type || null,
        } : null,
        unreadCount,
      }
    }).filter(Boolean)

    // Sort by last message time
    conversations.sort((a, b) => {
      const aTime = a?.lastMessage?.created_at || ''
      const bTime = b?.lastMessage?.created_at || ''
      return bTime.localeCompare(aTime)
    })

    return NextResponse.json({ conversations })
  } catch (error) {
    console.error('Get messages error:', error)
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 })
  }
}

// POST send message
export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    // Try to add missing columns on first call
    await addMissingMessageColumns()

    const { sender_id, receiver_id, message, message_type, media_url, duration } = await req.json()

    if (!sender_id || !receiver_id || !message) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 })
    }

    const msgType = message_type || 'text'

    // Find or create conversation
    const { data: userConvos } = await supabaseServer
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', sender_id)

    const { data: otherConvos } = await supabaseServer
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', receiver_id)

    const userConvoIds = new Set(userConvos?.map(c => c.conversation_id) || [])
    const sharedConvo = otherConvos?.find(c => userConvoIds.has(c.conversation_id))

    let convoId = sharedConvo?.conversation_id

    if (!convoId) {
      // Create new conversation
      const { data: newConvo, error: convoError } = await supabaseServer
        .from('conversations')
        .insert({ type: 'direct', created_by: sender_id })
        .select('id')
        .single()

      if (convoError || !newConvo) {
        console.error('Create conversation error:', convoError)
        return NextResponse.json({ error: 'Failed to create conversation' }, { status: 400 })
      }

      convoId = newConvo.id

      // Add both participants
      await supabaseServer.from('conversation_participants').insert([
        { conversation_id: convoId, user_id: sender_id, role: 'member' },
        { conversation_id: convoId, user_id: receiver_id, role: 'member' },
      ])
    }

    // Build insert data — only include columns that exist
    const insertData: Record<string, unknown> = {
      conversation_id: convoId,
      sender_id,
      message_type: msgType,
      content: message,
    }

    const hasMediaUrl = await checkColumnExists('media_url')
    const hasDuration = await checkColumnExists('duration')

    if (media_url && hasMediaUrl) insertData.media_url = media_url
    if (duration != null && hasDuration) insertData.duration = duration

    // Insert message
    let { data: msg, error } = await supabaseServer
      .from('messages')
      .insert(insertData)
      .select('*')
      .single()

    // If insert fails due to missing column, retry without the problematic columns
    if (error && error.message && (
      error.message.includes('Could not find') && error.message.includes('column') ||
      error.message.includes('column') && error.message.includes('does not exist')
    )) {
      // Extract column name from error message
      const missingCol = error.message.match(/['"](\w+)['"]/)?.[1] ||
                          error.message.match(/column "(\w+)"/)?.[1]
      if (missingCol) {
        console.warn(`Column "${missingCol}" missing from messages table, retrying without it`)
        knownMissingColumns.add(missingCol)
        delete insertData[missingCol]

        // Retry insert
        const retry = await supabaseServer
          .from('messages')
          .insert(insertData)
          .select('*')
          .single()

        if (retry.error) {
          console.error('Insert message retry error:', retry.error)
          return NextResponse.json({ error: retry.error.message }, { status: 400 })
        }
        msg = retry.data
        error = null
      }
    }

    if (error || !msg) {
      console.error('Insert message error:', error)
      return NextResponse.json({ error: error?.message || 'Failed to insert message' }, { status: 400 })
    }

    // Update conversation last_message_at
    await supabaseServer
      .from('conversations')
      .update({ last_message_at: new Date().toISOString() })
      .eq('id', convoId)

    // Fetch sender profile
    const { data: senderProfile } = await supabaseServer
      .from('profiles')
      .select('id, username, profile_image')
      .eq('id', sender_id)
      .single()

    // Get the other user's last_read_at for seen status
    const { data: otherParticipant } = await supabaseServer
      .from('conversation_participants')
      .select('last_read_at')
      .eq('conversation_id', convoId)
      .eq('user_id', receiver_id)
      .single()

    const otherLastReadAt = otherParticipant?.last_read_at
    const seen = otherLastReadAt ? new Date(msg.created_at) <= new Date(otherLastReadAt) : false

    const enrichedMsg = {
      id: msg.id,
      sender_id: msg.sender_id,
      receiver_id,
      message: msg.content,
      seen,
      created_at: msg.created_at,
      sender: senderProfile || null,
      message_type: msg.message_type || 'text',
      media_url: msg.media_url || media_url || null,
      duration: msg.duration ?? duration ?? null,
    }

    // Create notification (with 24-hour dedup per sender)
    try {
      await createNotification({
        user_id: receiver_id,
        type: 'message',
        reference_id: msg.id,
        actor_id: sender_id,
      })
    } catch (notifErr) {
      console.error('Notification error:', notifErr)
    }

    return NextResponse.json({ message: enrichedMsg })
  } catch (error) {
    console.error('Send message error:', error)
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 })
  }
}

// PUT mark messages as read (update last_read_at in conversation_participants)
export async function PUT(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { userId, otherUserId } = await req.json()

    if (!userId || !otherUserId) {
      return NextResponse.json({ error: 'userId and otherUserId are required' }, { status: 400 })
    }

    // Find the conversation between these two users
    const { data: userConvos } = await supabaseServer
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', userId)

    const { data: otherConvos } = await supabaseServer
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', otherUserId)

    const userConvoIds = new Set(userConvos?.map(c => c.conversation_id) || [])
    const sharedConvo = otherConvos?.find(c => userConvoIds.has(c.conversation_id))

    if (!sharedConvo) {
      // No conversation exists, nothing to mark as read
      return NextResponse.json({ success: true, message: 'No conversation found' })
    }

    const convoId = sharedConvo.conversation_id
    const now = new Date().toISOString()

    // Update last_read_at for the current user in this conversation
    const { error: updateError } = await supabaseServer
      .from('conversation_participants')
      .update({ last_read_at: now })
      .eq('conversation_id', convoId)
      .eq('user_id', userId)

    if (updateError) {
      console.error('Update last_read_at error:', updateError)
      return NextResponse.json({ error: 'Failed to mark messages as read' }, { status: 400 })
    }

    return NextResponse.json({ success: true, last_read_at: now })
  } catch (error) {
    console.error('Mark as read error:', error)
    return NextResponse.json({ error: 'Failed to mark messages as read' }, { status: 500 })
  }
}

// DELETE unsend or delete_for_me
export async function DELETE(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { message_id, user_id, mode } = await req.json()

    if (!message_id || !user_id || !mode) {
      return NextResponse.json({ error: 'message_id, user_id, and mode are required' }, { status: 400 })
    }

    if (mode !== 'unsend' && mode !== 'delete_for_me') {
      return NextResponse.json({ error: 'mode must be "unsend" or "delete_for_me"' }, { status: 400 })
    }

    // Fetch the message to verify it exists
    const { data: message, error: fetchError } = await supabaseServer
      .from('messages')
      .select('id, sender_id, deleted_for')
      .eq('id', message_id)
      .single()

    if (fetchError || !message) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 })
    }

    if (mode === 'unsend') {
      // Only the sender can unsend a message
      if (message.sender_id !== user_id) {
        return NextResponse.json({ error: 'You can only unsend your own messages' }, { status: 403 })
      }

      // Set is_deleted = true (hides it for BOTH users)
      const { error: updateError } = await supabaseServer
        .from('messages')
        .update({ is_deleted: true })
        .eq('id', message_id)

      if (updateError) {
        console.error('Unsend message error:', updateError)
        return NextResponse.json({ error: 'Failed to unsend message' }, { status: 400 })
      }

      // Delete all reactions for this message
      try {
        await supabaseServer
          .from('message_reactions')
          .delete()
          .eq('message_id', message_id)
      } catch (reactionErr) {
        // Reactions table may not exist; log but don't fail
        console.warn('Could not delete message reactions:', reactionErr)
      }

      return NextResponse.json({ success: true })
    }

    // mode === 'delete_for_me'
    const hasDeletedFor = await checkColumnExists('deleted_for')

    if (hasDeletedFor) {
      // Try to add the column in case it doesn't actually exist yet
      await addMissingMessageColumns()

      // Re-check after migration attempt
      const stillExists = await checkColumnExists('deleted_for')

      if (stillExists) {
        // Append the user_id to the comma-separated deleted_for column
        const currentDeletedFor = (message as any).deleted_for || ''
        const existingIds = currentDeletedFor ? currentDeletedFor.split(',').map((id: string) => id.trim()) : []

        // Only add if not already present
        if (!existingIds.includes(user_id)) {
          const newDeletedFor = existingIds.length > 0
            ? `${existingIds.join(',')},${user_id}`
            : user_id

          const { error: updateError } = await supabaseServer
            .from('messages')
            .update({ deleted_for: newDeletedFor })
            .eq('id', message_id)

          if (updateError) {
            console.error('Delete for me error (deleted_for update):', updateError)
            // Fallback to is_deleted = true
            const { error: fallbackError } = await supabaseServer
              .from('messages')
              .update({ is_deleted: true })
              .eq('id', message_id)

            if (fallbackError) {
              console.error('Delete for me fallback error:', fallbackError)
              return NextResponse.json({ error: 'Failed to delete message' }, { status: 400 })
            }
          }
        }

        return NextResponse.json({ success: true })
      }
    }

    // Fallback: deleted_for column doesn't exist, use is_deleted = true
    const { error: fallbackError } = await supabaseServer
      .from('messages')
      .update({ is_deleted: true })
      .eq('id', message_id)

    if (fallbackError) {
      console.error('Delete for me fallback error:', fallbackError)
      return NextResponse.json({ error: 'Failed to delete message' }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete message error:', error)
    return NextResponse.json({ error: 'Failed to delete message' }, { status: 500 })
  }
}
