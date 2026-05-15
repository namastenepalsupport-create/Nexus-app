import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error. Please try again later.' }, { status: 500 })
    }

    const { email, password, username } = await req.json()

    if (!email || !password || !username) {
      return NextResponse.json({ error: 'Email, password, and username are required' }, { status: 400 })
    }

    // Check if username exists
    const { data: existingUser } = await supabaseServer
      .from('profiles')
      .select('id')
      .eq('username', username)
      .single()

    if (existingUser) {
      return NextResponse.json({ error: 'Username already taken' }, { status: 409 })
    }

    // Create auth user
    const { data, error } = await supabaseServer.auth.signUp({
      email,
      password,
      options: {
        data: { username },
      },
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // Auto-create profile row for the new user
    if (data.user) {
      const { error: profileError } = await supabaseServer
        .from('profiles')
        .upsert({
          id: data.user.id,
          email,
          username,
          full_name: null,
          profile_image: null,
          bio: null,
          followers_count: 0,
          following_count: 0,
          posts_count: 0,
          is_verified: false,
          is_private: false,
        })

      if (profileError) {
        console.error('Failed to create profile during registration:', profileError)
        // Don't fail the registration, just log the error
      }
    }

    return NextResponse.json({ user: data.user, message: 'Registration successful' })
  } catch (error) {
    console.error('Register error:', error)
    return NextResponse.json({ error: 'Registration failed. Please try again.' }, { status: 500 })
  }
}
