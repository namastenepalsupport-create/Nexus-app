import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer, isSupabaseServerConfigured } from '@/lib/supabase-server'

const MAX_FILE_SIZE = 100 * 1024 * 1024 // 100 MB

// Allowed MIME types
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif']
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo', 'video/3gpp']

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseServerConfigured) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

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

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: `File too large. Maximum size is 100 MB.` }, { status: 400 })
    }

    // Determine bucket and validate file type
    const isVideo = file.type.startsWith('video/')
    const isImage = file.type.startsWith('image/')

    let targetBucket = bucket || 'images'
    if (isVideo) {
      targetBucket = 'videos'
    } else if (isImage) {
      targetBucket = 'images'
    }

    if (!isImage && !isVideo) {
      return NextResponse.json({ error: 'Unsupported file type. Only images and videos are allowed.' }, { status: 400 })
    }

    if (isImage && !ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return NextResponse.json({ error: `Unsupported image format: ${file.type}` }, { status: 400 })
    }

    if (isVideo && !ALLOWED_VIDEO_TYPES.includes(file.type)) {
      // Be lenient with video types - accept common containers
      const ext = file.name.split('.').pop()?.toLowerCase()
      const allowedExtensions = ['mp4', 'webm', 'mov', 'avi', '3gp', 'mkv', 'm4v']
      if (!ext || !allowedExtensions.includes(ext)) {
        return NextResponse.json({ error: `Unsupported video format. Accepted: mp4, webm, mov, avi, 3gp, mkv` }, { status: 400 })
      }
    }

    // Ensure the bucket exists - try to get it first
    const { data: buckets } = await supabaseServer.storage.listBuckets()
    const bucketExists = buckets?.some(b => b.id === targetBucket)

    if (!bucketExists) {
      // Create the bucket if it doesn't exist
      const { error: createBucketError } = await supabaseServer.storage.createBucket(targetBucket, {
        public: true,
        fileSizeLimit: MAX_FILE_SIZE,
      })
      if (createBucketError) {
        console.error('Failed to create bucket:', createBucketError)
        // Try using 'posts' bucket as fallback, or create with different settings
        const { error: createBucketError2 } = await supabaseServer.storage.createBucket(targetBucket, {
          public: true,
        })
        if (createBucketError2) {
          // If still failing, try uploading to existing 'stories' bucket
          targetBucket = 'stories'
        }
      }
    }

    // Generate unique file path
    const timestamp = Date.now()
    const randomSuffix = Math.random().toString(36).substring(2, 8)
    const ext = file.name.split('.').pop() || (isVideo ? 'mp4' : 'jpg')
    const filePath = `${userId}/${timestamp}-${randomSuffix}.${ext}`

    // Convert File to ArrayBuffer for upload
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabaseServer.storage
      .from(targetBucket)
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
      })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      return NextResponse.json({ error: `Upload failed: ${uploadError.message}` }, { status: 500 })
    }

    // Get public URL
    const { data: urlData } = supabaseServer.storage
      .from(targetBucket)
      .getPublicUrl(filePath)

    const publicUrl = urlData?.publicUrl

    if (!publicUrl) {
      return NextResponse.json({ error: 'Failed to get file URL' }, { status: 500 })
    }

    return NextResponse.json({
      url: publicUrl,
      path: filePath,
      bucket: targetBucket,
      type: isVideo ? 'video' : 'image',
    })
  } catch (error) {
    console.error('Upload route error:', error)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}
