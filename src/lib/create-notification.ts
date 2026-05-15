import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

interface CreateNotificationParams {
  user_id: string
  actor_id: string
  type: 'like' | 'comment' | 'follow' | 'message'
  reference_id?: string | null
}

/**
 * Create a notification with 24-hour deduplication.
 *
 * Before inserting, checks if a notification with the same `user_id`,
 * `actor_id`, and `type` already exists within the last 24 hours.
 * If it does, the existing notification is updated (read reset to false,
 * timestamp refreshed, reference_id updated) instead of creating a duplicate.
 */
export async function createNotification({
  user_id,
  actor_id,
  type,
  reference_id = null,
}: CreateNotificationParams): Promise<{ id: string; updated: boolean } | null> {
  // Don't create self-notifications
  if (user_id === actor_id) return null

  if (!isSupabaseServerConfigured) {
    console.error('Supabase not configured, cannot create notification')
    return null
  }

  // Deduplication: check for an existing notification with the same
  // user_id + actor_id + type (+ reference_id for like/comment) within the last 24 hours
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  let query = supabaseServer
    .from('notifications')
    .select('id')
    .eq('user_id', user_id)
    .eq('actor_id', actor_id)
    .eq('type', type)
    .gte('created_at', twentyFourHoursAgo)

  // For like/comment, also deduplicate by reference_id (specific post)
  if ((type === 'like' || type === 'comment') && reference_id) {
    query = query.eq('reference_id', reference_id)
  }

  const { data: existing } = await query.maybeSingle()

  if (existing) {
    // Update existing notification instead of creating a duplicate
    const updateData: Record<string, unknown> = {
      read: false,
      created_at: new Date().toISOString(),
    }
    if (reference_id !== undefined) {
      updateData.reference_id = reference_id
    }

    const { error } = await supabaseServer
      .from('notifications')
      .update(updateData)
      .eq('id', existing.id)

    if (error) {
      console.error('Update notification error:', error)
      return null
    }

    return { id: existing.id, updated: true }
  }

  // No duplicate found — insert a new notification
  const insertData: Record<string, unknown> = {
    user_id,
    type,
    actor_id,
    read: false,
  }
  if (reference_id !== undefined) {
    insertData.reference_id = reference_id
  }

  const { data, error } = await supabaseServer
    .from('notifications')
    .insert(insertData)
    .select('id')
    .single()

  if (error) {
    console.error('Insert notification error:', error)
    return null
  }

  return { id: data.id, updated: false }
}
