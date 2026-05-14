import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const userId = formData.get('userId') as string | null
    const bucket = (formData.get('bucket') as string) || 'images'

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    // Validate file size (max 100MB)
    const maxSize = 100 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json({ error: 'File too large. Maximum 100MB allowed.' }, { status: 400 })
    }

    // Validate file type
    const allowedTypes = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic',
      'video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo',
      'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm',
    ]
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: 'File type not supported' }, { status: 400 })
    }

    // Determine bucket based on file type
    let targetBucket = bucket
    if (file.type.startsWith('video/')) {
      targetBucket = 'videos'
    } else if (file.type.startsWith('image/')) {
      targetBucket = 'images'
    } else if (file.type.startsWith('audio/')) {
      targetBucket = 'audio'
    }

    // Generate unique file path
    const ext = file.name.split('.').pop() || 'bin'
    const timestamp = Date.now()
    const randomStr = Math.random().toString(36).substring(2, 12)
    const filePath = `${userId}/${timestamp}-${randomStr}.${ext}`

    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from(targetBucket)
      .upload(filePath, file, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: false,
      })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      // Try avatars bucket if target bucket doesn't exist
      if (uploadError.message?.includes('not found') || uploadError.message?.includes('does not exist')) {
        const { data: avatarData, error: avatarError } = await supabase.storage
          .from('avatars')
          .upload(filePath, file, {
            contentType: file.type,
            cacheControl: '3600',
            upsert: false,
          })

        if (avatarError) {
          return NextResponse.json({ error: avatarError.message }, { status: 400 })
        }

        const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(avatarData.path)
        return NextResponse.json({ url: urlData.publicUrl })
      }
      return NextResponse.json({ error: uploadError.message }, { status: 400 })
    }

    // Get public URL
    const { data: urlData } = supabase.storage.from(targetBucket).getPublicUrl(uploadData.path)

    return NextResponse.json({ url: urlData.publicUrl })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}
