import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

export async function POST(req: NextRequest) {
  try {
    const { access_token } = await req.json()
    
    if (!access_token) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 })
    }

    const supabase = createClient(supabaseUrl, serviceKey)
    
    const { data: { user }, error } = await supabase.auth.getUser(access_token)

    if (error || !user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
    }

    // Get profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    return NextResponse.json({ user, profile })
  } catch (error) {
    console.error('Session error:', error)
    return NextResponse.json({ error: 'Session verification failed' }, { status: 500 })
  }
}
