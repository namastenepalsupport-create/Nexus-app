import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

export async function GET(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
    const searchParams = req.nextUrl.searchParams
    const query = searchParams.get('q')
    const type = searchParams.get('type') || 'all' // all, users, posts, hashtags

    if (!query) {
      return NextResponse.json({ error: 'Search query is required' }, { status: 400 })
    }

    const results: any = { users: [], posts: [], hashtags: [] }

    if (type === 'all' || type === 'users') {
      const { data: users } = await supabase
        .from('profiles')
        .select('*')
        .or(`username.ilike.%${query}%,bio.ilike.%${query}%`)
        .limit(20)
      results.users = users || []
    }

    if (type === 'all' || type === 'posts') {
      const { data: posts } = await supabase
        .from('posts')
        .select(`
          *,
          user:profiles(id, username, profile_image)
        `)
        .or(`caption.ilike.%${query}%,type.eq.${query}`)
        .order('created_at', { ascending: false })
        .limit(20)
      results.posts = posts || []
    }

    if (type === 'all' || type === 'hashtags') {
      const { data: posts } = await supabase
        .from('posts')
        .select('caption')
        .ilike('caption', `%#${query}%`)
        .limit(100)
      
      // Extract unique hashtags
      const hashtags = new Set<string>()
      posts?.forEach(post => {
        const matches = post.caption?.match(/#[\w]+/g)
        matches?.forEach(tag => {
          if (tag.toLowerCase().includes(query.toLowerCase())) {
            hashtags.add(tag)
          }
        })
      })
      results.hashtags = Array.from(hashtags).slice(0, 20)
    }

    return NextResponse.json({ results })
  } catch (error) {
    console.error('Search error:', error)
    return NextResponse.json({ error: 'Search failed' }, { status: 500 })
  }
}
