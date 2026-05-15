# Task 5 - Fix Story Music Playback & Add Music Preview

## Agent: Task 5 Agent

## Summary
Fixed the broken YouTube music playback in story viewer by replacing the `<audio>` element approach with the YouTube IFrame API. Added music preview playback in the story creation screen.

## Files Modified
1. `/src/types/index.ts` - Added `music_video_id: string | null` to Story interface
2. `/src/app/api/stories/route.ts` - Accept and store `music_video_id` in POST handler
3. `/src/components/nexus/story-viewer.tsx` - Replaced `<audio>` with YouTube IFrame API player
4. `/src/components/nexus/story-create-screen.tsx` - Added `music_video_id` to POST body, music preview playback, animated equalizers

## Key Changes

### YouTube IFrame API Integration
- `YouTubeAudioPlayer` component in story-viewer.tsx: Loads YouTube IFrame API script, creates hidden player, supports play/pause/volume control
- `MiniYouTubePlayer` component in story-create-screen.tsx: Lightweight preview player (30s offset, 15s duration, auto-stop)
- `getYouTubeVideoId()` helper: Extracts video ID from various YouTube URL formats

### Music Preview in Story Create
- Play/pause button overlay on each song thumbnail in music picker
- Animated equalizer bars during preview playback
- Play/pause toggle in story preview area for selected song
- Preview stops on submit or song removal

### Data Flow
- Story creation now sends `music_video_id` (the YouTube video ID directly) alongside `music_url`
- Story viewer resolves video ID from `music_video_id` field first, falls back to extracting from `music_url`

## Lint Status
✅ 0 errors, 0 warnings
