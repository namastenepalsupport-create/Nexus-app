import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error. Please try again later.' }, { status: 500 })
    }

    const { email, password } = await req.json()

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 })
    }

    const { data, error } = await supabaseServer.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }

    // Get profile
    const { data: profile, error: profileError } = await supabaseServer
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single()

    // If profile doesn't exist, create it (handles legacy users or users whose profile wasn't created during registration)
    if (profileError || !profile) {
      const username = data.user.user_metadata?.username || email.split('@')[0]
      const { data: newProfile, error: createError } = await supabaseServer
        .from('profiles')
        .upsert({
          id: data.user.id,
          email: data.user.email,
          username,
          full_name: data.user.user_metadata?.full_name || null,
          profile_image: data.user.user_metadata?.avatar_url || null,
        })
        .select()
        .single()

      if (createError) {
        console.error('Failed to create profile:', createError)
        // Still return session even if profile creation fails
        return NextResponse.json({
          session: data.session,
          user: data.user,
          profile: { id: data.user.id, email: data.user.email, username }
        })
      }

      return NextResponse.json({
        session: data.session,
        user: data.user,
        profile: newProfile
      })
    }

    return NextResponse.json({
      session: data.session,
      user: data.user,
      profile
    })
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json({ error: 'Login failed. Please try again.' }, { status: 500 })
  }
}
