import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    const { access_token, refresh_token } = await req.json()

    if (!access_token) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 })
    }

    // Validate the access token
    const { data: { user }, error } = await supabaseServer.auth.getUser(access_token)

    if (error || !user) {
      // If token is expired and we have a refresh token, try to refresh
      if (refresh_token) {
        try {
          const { data: refreshData, error: refreshError } = await supabaseServer.auth.refreshSession({
            refresh_token,
          })

          if (refreshError || !refreshData.user) {
            return NextResponse.json({ error: 'Session expired. Please sign in again.' }, { status: 401 })
          }

          // Get profile with refreshed session
          const { data: profile } = await supabaseServer
            .from('profiles')
            .select('*')
            .eq('id', refreshData.user.id)
            .single()

          // Auto-create profile if missing
          if (!profile) {
            const username = refreshData.user.user_metadata?.username || refreshData.user.email?.split('@')[0]
            const { data: newProfile } = await supabaseServer
              .from('profiles')
              .upsert({
                id: refreshData.user.id,
                email: refreshData.user.email,
                username,
              })
              .select()
              .single()

            return NextResponse.json({
              user: refreshData.user,
              profile: newProfile,
              session: refreshData.session,
            })
          }

          return NextResponse.json({
            user: refreshData.user,
            profile,
            session: refreshData.session,
          })
        } catch {
          return NextResponse.json({ error: 'Session expired. Please sign in again.' }, { status: 401 })
        }
      }

      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    // Get profile
    const { data: profile, error: profileError } = await supabaseServer
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    // Auto-create profile if missing
    if (profileError || !profile) {
      const username = user.user_metadata?.username || user.email?.split('@')[0]
      const { data: newProfile } = await supabaseServer
        .from('profiles')
        .upsert({
          id: user.id,
          email: user.email,
          username,
        })
        .select()
        .single()

      return NextResponse.json({ user, profile: newProfile })
    }

    return NextResponse.json({ user, profile })
  } catch (error) {
    console.error('Session error:', error)
    return NextResponse.json({ error: 'Session verification failed' }, { status: 500 })
  }
}
