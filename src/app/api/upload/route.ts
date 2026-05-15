import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// Allowed buckets and their valid MIME prefixes
const BUCKET_CONFIG: Record<string, string[]> = {
  images: ['image/'],
  videos: ['video/'],
  stories: ['image/', 'video/'],
  avatars: ['image/'],
  audio: ['audio/', 'video/webm'], // voice messages are often webm
}

const MAX_FILE_SIZE = 100 * 1024 * 1024 // 100 MB

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, serviceKey)

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const userId = formData.get('userId') as string | null
    const bucket = formData.get('bucket') as string | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    if (!bucket) {
      return NextResponse.json({ error: 'Bucket name is required' }, { status: 400 })
    }

    // Validate bucket
    const allowedMimes = BUCKET_CONFIG[bucket]
    if (!allowedMimes) {
      return NextResponse.json(
        { error: `Invalid bucket "${bucket}". Allowed: ${Object.keys(BUCKET_CONFIG).join(', ')}` },
        { status: 400 }
      )
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Max 100 MB.` },
        { status: 400 }
      )
    }

    // Validate MIME type
    const isMimeAllowed = allowedMimes.some(prefix => file.type.startsWith(prefix))
    if (!isMimeAllowed) {
      return NextResponse.json(
        { error: `File type "${file.type}" not allowed in bucket "${bucket}"` },
        { status: 400 }
      )
    }

    // Ensure the storage bucket exists
    const { data: buckets } = await supabase.storage.listBuckets()
    const bucketExists = buckets?.some(b => b.id === bucket)

    if (!bucketExists) {
      // Create the bucket with public access
      const { error: createError } = await supabase.storage.createBucket(bucket, {
        public: true,
        fileSizeLimit: MAX_FILE_SIZE,
      })
      if (createError) {
        console.error('Create bucket error:', createError)
        // Bucket might have been created by a concurrent request, try to continue
      }
    }

    // Generate a unique file path
    const timestamp = Date.now()
    const randomSuffix = Math.random().toString(36).slice(2, 8)
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const ext = sanitizedName.includes('.') ? sanitizedName.split('.').pop() : ''
    const filePath = `${userId}/${timestamp}-${randomSuffix}${ext ? `.${ext}` : ''}`

    // Convert File to ArrayBuffer for upload
    const arrayBuffer = await file.arrayBuffer()

    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(filePath, arrayBuffer, {
        contentType: file.type,
        upsert: false,
      })

    if (uploadError) {
      console.error('Supabase upload error:', uploadError)

      // If it's an RLS/policy error, try to set the bucket to public first
      if (uploadError.message?.includes('policy') || uploadError.message?.includes('permission')) {
        // Try updating bucket to public
        await supabase.storage.updateBucket(bucket, { public: true })

        // Retry upload
        const { data: retryData, error: retryError } = await supabase.storage
          .from(bucket)
          .upload(filePath, arrayBuffer, {
            contentType: file.type,
            upsert: false,
          })

        if (retryError) {
          return NextResponse.json({ error: `Upload failed: ${retryError.message}` }, { status: 500 })
        }

        // Get public URL
        const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(retryData.path)
        return NextResponse.json({ url: urlData.publicUrl, path: retryData.path })
      }

      return NextResponse.json({ error: `Upload failed: ${uploadError.message}` }, { status: 500 })
    }

    // Get public URL
    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(uploadData.path)

    return NextResponse.json({ url: urlData.publicUrl, path: uploadData.path })
  } catch (error) {
    console.error('Upload API error:', error)
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 })
  }
}
