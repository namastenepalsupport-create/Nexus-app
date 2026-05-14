---
Task ID: 1
Agent: main
Task: Fix supabaseUrl is required error, Add double-tap to like, Replace web video player with native-like player

Work Log:
- Verified .env file exists with correct NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY values
- Confirmed supabase.ts already has safe client fallback (createSafeClient) - no crash on missing env vars
- Dev server is running fine with 200 status codes on all API routes
- Added double-tap to like on image posts using onDoubleClick handler with Instagram-style heart animation
- Added double-tap to like on video posts using lastTapRef with 300ms threshold for double-tap detection
- Heart animation uses framer-motion AnimatePresence with scale-in effect and fade-out
- Removed browser `controls` attribute from video elements in PostCard
- Created custom native-like video controls: play/pause button, seekable progress bar, time display, mute/unmute
- Controls auto-hide after 3 seconds when video is playing
- Single tap on video toggles controls visibility, double tap triggers like
- Updated ReelsScreen with same native video player controls and double-tap to like
- Reels now have custom progress bar, play/pause, time display, and mute controls
- Lint check passed with no errors
- Compilation successful

Stage Summary:
- Double-tap to like works on both image and video posts in feed
- Instagram-style white heart animation appears on double-tap
- Video player is now native-app-like (no browser controls, custom overlay controls)
- Reels screen also updated with native video controls and double-tap like
- All changes compile and lint successfully
