import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// GET endpoint: Fetch all active stories grouped by user
export async function GET(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
    const supabase = createClient(supabaseUrl, serviceKey)

    const searchParams = req.nextUrl.searchParams
    const userId = searchParams.get('userId')

    // 1. Fetch all non-expired stories with user profile
    const { data: stories, error: storiesError } = await supabase
      .from('stories')
      .select(`
        *,
        user:profiles(id, username, profile_image, full_name)
      `)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })

    if (storiesError) {
      console.error('Fetch stories error:', storiesError)
      // If the table doesn't exist yet, return empty arrays
      return NextResponse.json({ storyGroups: [] })
    }

    if (!stories || stories.length === 0) {
      return NextResponse.json({ storyGroups: [] })
    }

    const storyIds = stories.map((s: { id: string }) => s.id)

    // 2. Fetch story_views for the current user
    let viewedStoryIds: Set<string> = new Set()
    if (userId) {
      const { data: views, error: viewsError } = await supabase
        .from('story_views')
        .select('story_id')
        .eq('user_id', userId)
        .in('story_id', storyIds)

      if (!viewsError && views) {
        viewedStoryIds = new Set(views.map((v: { story_id: string }) => v.story_id))
      }
    }

    // 3. Fetch story_reactions for all the fetched stories
    const { data: reactions, error: reactionsError } = await supabase
      .from('story_reactions')
      .select('story_id, user_id, emoji, created_at, user:profiles(id, username, profile_image)')
      .in('story_id', storyIds)

    const reactionsMap = new Map<string, typeof reactions>()
    if (!reactionsError && reactions) {
      for (const reaction of reactions) {
        const sid = (reaction as { story_id: string }).story_id
        if (!reactionsMap.has(sid)) {
          reactionsMap.set(sid, [])
        }
        reactionsMap.get(sid)!.push(reaction)
      }
    }

    // 4. Group stories by user_id, mark has_unviewed based on views
    const groupsMap = new Map<
      string,
      {
        user: Record<string, unknown>
        stories: Record<string, unknown>[]
        has_unviewed: boolean
        latestCreatedAt: string
      }
    >()

    for (const story of stories) {
      const uid = story.user_id
      if (!groupsMap.has(uid)) {
        groupsMap.set(uid, {
          user: story.user,
          stories: [],
          has_unviewed: false,
          latestCreatedAt: story.created_at,
        })
      }

      const group = groupsMap.get(uid)!

      // Attach reactions and viewed status to the story
      const storyWithExtras = {
        ...story,
        reactions: reactionsMap.get(story.id) || [],
        viewed: viewedStoryIds.has(story.id),
      }

      group.stories.push(storyWithExtras)

      // If any story in this group hasn't been viewed, mark has_unviewed
      if (!viewedStoryIds.has(story.id)) {
        group.has_unviewed = true
      }

      // Track the most recent story for sorting
      if (story.created_at > group.latestCreatedAt) {
        group.latestCreatedAt = story.created_at
      }
    }

    // 5. Sort groups: own user first, then by most recent story
    const storyGroups = Array.from(groupsMap.values()).sort((a, b) => {
      // Own user first
      if (userId) {
        const aIsOwn = (a.user as { id: string }).id === userId
        const bIsOwn = (b.user as { id: string }).id === userId
        if (aIsOwn && !bIsOwn) return -1
        if (!aIsOwn && bIsOwn) return 1
      }
      // Then by most recent story
      return b.latestCreatedAt.localeCompare(a.latestCreatedAt)
    })

    return NextResponse.json({ storyGroups })
  } catch (error) {
    console.error('Get stories error:', error)
    // Gracefully return empty result instead of error
    return NextResponse.json({ storyGroups: [] })
  }
}

// POST endpoint: Create a new story, react to a story, or mark story as viewed
export async function POST(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
    const supabase = createClient(supabaseUrl, serviceKey)

    const body = await req.json()
    const action = body.action

    // --- React to a story ---
    if (action === 'react') {
      const { story_id, user_id, emoji } = body

      if (!story_id || !user_id || !emoji) {
        return NextResponse.json(
          { error: 'Story ID, User ID, and emoji are required' },
          { status: 400 }
        )
      }

      const { data: reaction, error } = await supabase
        .from('story_reactions')
        .insert({ story_id, user_id, emoji })
        .select(`
          *,
          user:profiles(id, username, profile_image)
        `)
        .single()

      if (error) {
        console.error('React to story error:', error)
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      return NextResponse.json({ reaction })
    }

    // --- Mark story as viewed ---
    if (action === 'view') {
      const { story_id, user_id } = body

      if (!story_id || !user_id) {
        return NextResponse.json(
          { error: 'Story ID and User ID are required' },
          { status: 400 }
        )
      }

      // Use upsert via service role to ignore duplicates (ON CONFLICT)
      // Note: story_views may not have a 'viewed_at' column, so we try with it first
      let insertData: Record<string, unknown> = { story_id, user_id, viewed_at: new Date().toISOString() }
      let { data: view, error } = await supabase
        .from('story_views')
        .upsert(insertData, { onConflict: 'story_id,user_id' })
        .select()
        .single()

      // If viewed_at column doesn't exist, retry without it
      if (error && error.message && error.message.includes('Could not find')) {
        insertData = { story_id, user_id }
        const retry = await supabase
          .from('story_views')
          .upsert(insertData, { onConflict: 'story_id,user_id' })
          .select()
          .single()
        view = retry.data
        error = retry.error
      }

      if (error) {
        console.error('Mark story viewed error:', error)
        return NextResponse.json({ error: error.message }, { status: 400 })
      }

      return NextResponse.json({ view })
    }

    // --- Create a new story (default action) ---
    const {
      user_id,
      media_url,
      media_type,
      caption,
      music_title,
      music_artist,
      music_url,
      music_thumbnail,
      duration,
    } = body

    if (!user_id || !media_url) {
      return NextResponse.json(
        { error: 'User ID and media URL are required' },
        { status: 400 }
      )
    }

    // Calculate expiration: 24 hours from now
    const now = new Date()
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()

    // Cap duration at 30 seconds (like Instagram/WhatsApp stories with music)
    const cappedDuration = duration ? Math.min(duration, 30) : null

    const { data: story, error } = await supabase
      .from('stories')
      .insert({
        user_id,
        media_url,
        media_type: media_type || 'image',
        caption: caption || null,
        music_title: music_title || null,
        music_artist: music_artist || null,
        music_url: music_url || null,
        music_thumbnail: music_thumbnail || null,
        duration: cappedDuration,
        expires_at: expiresAt,
        created_at: now.toISOString(),
      })
      .select(`
        *,
        user:profiles(id, username, profile_image, full_name)
      `)
      .single()

    if (error) {
      console.error('Create story error:', error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ story }, { status: 201 })
  } catch (error) {
    console.error('Post stories error:', error)
    return NextResponse.json({ error: 'Failed to process story request' }, { status: 500 })
  }
}

// DELETE endpoint: Delete a story (only own stories)
export async function DELETE(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
    const supabase = createClient(supabaseUrl, serviceKey)

    const body = await req.json()
    const { story_id, user_id } = body

    if (!story_id || !user_id) {
      return NextResponse.json(
        { error: 'Story ID and User ID are required' },
        { status: 400 }
      )
    }

    // Verify ownership before deleting
    const { data: story, error: fetchError } = await supabase
      .from('stories')
      .select('user_id')
      .eq('id', story_id)
      .single()

    if (fetchError || !story) {
      return NextResponse.json({ error: 'Story not found' }, { status: 404 })
    }

    if (story.user_id !== user_id) {
      return NextResponse.json(
        { error: 'You can only delete your own stories' },
        { status: 403 }
      )
    }

    const { error: deleteError } = await supabase
      .from('stories')
      .delete()
      .eq('id', story_id)
      .eq('user_id', user_id)

    if (deleteError) {
      console.error('Delete story error:', deleteError)
      return NextResponse.json({ error: deleteError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete story error:', error)
    return NextResponse.json({ error: 'Failed to delete story' }, { status: 500 })
  }
}
