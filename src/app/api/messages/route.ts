import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// GET messages between two users or chat list
export async function GET(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
    const searchParams = req.nextUrl.searchParams
    const userId = searchParams.get('userId')
    const otherUserId = searchParams.get('otherUserId')
    const page = parseInt(searchParams.get('page') || '0')
    const limit = parseInt(searchParams.get('limit') || '50')

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    if (otherUserId) {
      // Get messages between two users
      const { data: messages, error } = await supabase
        .from('messages')
        .select(`
          *,
          sender:profiles!messages_sender_id_fkey(id, username, profile_image),
          receiver:profiles!messages_receiver_id_fkey(id, username, profile_image)
        `)
        .or(`and(sender_id.eq.${userId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${userId})`)
        .order('created_at', { ascending: true })
        .range(page * limit, (page + 1) * limit - 1)

      if (error) return NextResponse.json({ error: error.message }, { status: 400 })

      // Mark messages as seen
      await supabase
        .from('messages')
        .update({ seen: true })
        .eq('sender_id', otherUserId)
        .eq('receiver_id', userId)
        .eq('seen', false)

      return NextResponse.json({ messages })
    }

    // Get chat list - get all unique conversations
    const { data: sentMessages, error: sentError } = await supabase
      .from('messages')
      .select(`
        *,
        receiver:profiles!messages_receiver_id_fkey(id, username, profile_image)
      `)
      .eq('sender_id', userId)
      .order('created_at', { ascending: false })

    const { data: receivedMessages, error: receivedError } = await supabase
      .from('messages')
      .select(`
        *,
        sender:profiles!messages_sender_id_fkey(id, username, profile_image)
      `)
      .eq('receiver_id', userId)
      .order('created_at', { ascending: false })

    if (sentError || receivedError) {
      return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 400 })
    }

    // Combine and deduplicate conversations
    const conversations = new Map()
    
    const allMessages = [...(sentMessages || []), ...(receivedMessages || [])]
    allMessages.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

    for (const msg of allMessages) {
      const otherUser = msg.sender_id === userId ? msg.receiver : msg.sender
      if (!conversations.has(otherUser.id)) {
        conversations.set(otherUser.id, {
          user: otherUser,
          lastMessage: msg,
          unreadCount: 0,
        })
      }
      if (msg.receiver_id === userId && !msg.seen) {
        const conv = conversations.get(msg.sender_id)
        if (conv) conv.unreadCount++
      }
    }

    return NextResponse.json({ conversations: Array.from(conversations.values()) })
  } catch (error) {
    console.error('Get messages error:', error)
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 })
  }
}

// POST send message
export async function POST(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
    const { sender_id, receiver_id, message } = await req.json()

    if (!sender_id || !receiver_id || !message) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 })
    }

    const { data: msg, error } = await supabase
      .from('messages')
      .insert({ sender_id, receiver_id, message })
      .select(`
        *,
        sender:profiles!messages_sender_id_fkey(id, username, profile_image),
        receiver:profiles!messages_receiver_id_fkey(id, username, profile_image)
      `)
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    // Create notification
    await supabase.from('notifications').insert({
      user_id: receiver_id,
      type: 'message',
      reference_id: msg.id,
      actor_id: sender_id,
    })

    return NextResponse.json({ message: msg })
  } catch (error) {
    console.error('Send message error:', error)
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 })
  }
}
