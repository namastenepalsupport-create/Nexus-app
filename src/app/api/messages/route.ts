import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// One-time migration flag for adding new message types
let migrationRun = false

async function ensureMessageTypesMigration() {
  if (migrationRun) return
  migrationRun = true
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
    // Add new message types to the CHECK constraint
    await supabase.rpc('exec_sql', {
      sql: `ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_message_type_check;
            ALTER TABLE public.messages ADD CONSTRAINT messages_message_type_check 
            CHECK (message_type IN ('text', 'image', 'video', 'voice', 'post_share', 'story_share', 'link', 'call_audio', 'call_video', 'story_reply'));`
    }).catch(() => {
      // RPC might not exist, try direct approach or silently fail
      // The constraint update can also be done manually via Supabase dashboard
    })
  } catch {
    // Silently ignore migration errors - can be done manually
  }
}

// GET conversations list or messages in a conversation
export async function GET(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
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
      const { data: userConvos } = await supabase
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', userId)

      const { data: otherConvos } = await supabase
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', otherUserId)

      const userConvoIds = new Set(userConvos?.map(c => c.conversation_id) || [])
      const sharedConvo = otherConvos?.find(c => userConvoIds.has(c.conversation_id))

      let convoId = sharedConvo?.conversation_id

      // If no conversation exists, create one
      if (!convoId) {
        const { data: newConvo, error: convoError } = await supabase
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
        await supabase.from('conversation_participants').insert([
          { conversation_id: convoId, user_id: userId, role: 'member' },
          { conversation_id: convoId, user_id: otherUserId, role: 'member' },
        ])
      }

      // Fetch messages in this conversation
      const { data: messages, error: msgError } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', convoId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: true })

      if (msgError) {
        console.error('Fetch messages error:', msgError)
        return NextResponse.json({ messages: [], conversationId: convoId })
      }

      // Get the other user's last_read_at to determine seen status
      const { data: otherParticipant } = await supabase
        .from('conversation_participants')
        .select('last_read_at')
        .eq('conversation_id', convoId)
        .eq('user_id', otherUserId)
        .single()

      const otherLastReadAt = otherParticipant?.last_read_at

      // Fetch sender profiles
      const senderIds = new Set(messages?.map(m => m.sender_id) || [])
      let senderMap = new Map()
      if (senderIds.size > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, username, profile_image')
          .in('id', Array.from(senderIds))
        senderMap = new Map(profiles?.map(p => [p.id, p]) || [])
      }

      // Normalize messages for frontend compatibility
      const enrichedMessages = messages?.map(m => {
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
      }) || []

      return NextResponse.json({ messages: enrichedMessages, conversationId: convoId })
    }

    // Get user's conversations list
    const { data: participants, error: partError } = await supabase
      .from('conversation_participants')
      .select('conversation_id, last_read_at')
      .eq('user_id', userId)

    if (partError || !participants || participants.length === 0) {
      return NextResponse.json({ conversations: [] })
    }

    const convoIds = participants.map(p => p.conversation_id)

    // Get all other participants for these conversations
    const { data: allParticipants } = await supabase
      .from('conversation_participants')
      .select('conversation_id, user_id')
      .in('conversation_id', convoIds)
      .neq('user_id', userId)

    // Get the other user for each conversation
    const otherUserIds = new Set(allParticipants?.map(p => p.user_id) || [])
    let profileMap = new Map()
    if (otherUserIds.size > 0) {
      const { data: profiles } = await supabase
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
    const { data: lastMessages } = await supabase
      .from('messages')
      .select('conversation_id, content, sender_id, created_at, is_deleted')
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
    // Run migration check
    await ensureMessageTypesMigration()

    const supabase = createClient(supabaseUrl, serviceKey)
    const { sender_id, receiver_id, message, message_type, media_url, duration } = await req.json()

    if (!sender_id || !receiver_id || !message) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 })
    }

    const msgType = message_type || 'text'

    // Find or create conversation
    const { data: userConvos } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', sender_id)

    const { data: otherConvos } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', receiver_id)

    const userConvoIds = new Set(userConvos?.map(c => c.conversation_id) || [])
    const sharedConvo = otherConvos?.find(c => userConvoIds.has(c.conversation_id))

    let convoId = sharedConvo?.conversation_id

    if (!convoId) {
      // Create new conversation
      const { data: newConvo, error: convoError } = await supabase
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
      await supabase.from('conversation_participants').insert([
        { conversation_id: convoId, user_id: sender_id, role: 'member' },
        { conversation_id: convoId, user_id: receiver_id, role: 'member' },
      ])
    }

    // Build insert data
    const insertData: Record<string, unknown> = {
      conversation_id: convoId,
      sender_id,
      message_type: msgType,
      content: message,
    }
    if (media_url) insertData.media_url = media_url
    if (duration != null) insertData.duration = duration

    // Insert message
    const { data: msg, error } = await supabase
      .from('messages')
      .insert(insertData)
      .select('*')
      .single()

    if (error) {
      console.error('Insert message error:', error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // Update conversation last_message_at
    await supabase
      .from('conversations')
      .update({ last_message_at: new Date().toISOString() })
      .eq('id', convoId)

    // Fetch sender profile
    const { data: senderProfile } = await supabase
      .from('profiles')
      .select('id, username, profile_image')
      .eq('id', sender_id)
      .single()

    // Get the other user's last_read_at for seen status
    const { data: otherParticipant } = await supabase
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
      media_url: msg.media_url || null,
      duration: msg.duration || null,
    }

    // Create notification
    try {
      await supabase.from('notifications').insert({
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
    const supabase = createClient(supabaseUrl, serviceKey)
    const { userId, otherUserId } = await req.json()

    if (!userId || !otherUserId) {
      return NextResponse.json({ error: 'userId and otherUserId are required' }, { status: 400 })
    }

    // Find the conversation between these two users
    const { data: userConvos } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', userId)

    const { data: otherConvos } = await supabase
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
    const { error: updateError } = await supabase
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
