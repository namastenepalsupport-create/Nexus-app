# Task: Fix Music Display and Autoplay Feature

## Summary of Changes

### 1. Enhanced PostCard Music Bar (`home-feed.tsx`)
- **Created new `MusicBar` component** with Facebook/Instagram-style design:
  - YouTube thumbnail as album art (when `music_video_id` exists)
  - Fallback music note icon when no thumbnail
  - Animated equalizer bars (4 bars with smooth animation when playing)
  - **Scrolling marquee text** (♫ Title — Artist) that animates when playing
  - Play/Pause button for manual toggle
  - Subtle background thumbnail with low opacity
  - Disc overlay on thumbnail when playing
  - **IntersectionObserver** for auto-play: when the post is visible in viewport, the equalizer animates and YouTube iframe starts playing; when scrolled away, it pauses
  - **Hidden YouTube iframe** for actual audio playback (autoplay when visible, removed when paused)

- **Replaced** the old basic music bar (simple button with truncated text) with the new enhanced MusicBar component
- **Expanded the condition**: Shows when `music_title`, `music_artist`, OR `music_video_id` exists (previously only `music_title || music_video_id`)

### 2. Enhanced Story Viewer Music (`story-viewer.tsx`)
- **Changed `audioEnabled` default from `false` to `true`** — music now auto-plays when viewing a story with music (Facebook-like behavior)
- **Replaced `<audio>` element with hidden YouTube iframe** for actual playback, since `music_url` is a YouTube watch URL that can't be played in HTML5 Audio
- **Added `getYouTubeId` function** to extract YouTube video ID from `music_url`
- **Added `hasMusic` computed flag** for consistent music detection
- **Enhanced music indicator bar** with:
  - YouTube thumbnail as album art
  - Fallback music note icon
  - 4 animated equalizer bars
  - **Scrolling marquee text** with ♪ prefix
  - Mini play/pause button within the indicator
  - Glass-morphism background (bg-black/40 backdrop-blur-md)
- **Audio toggle button** now shows when any music data exists (not just `music_url`)
- **YouTube iframe pauses when story is paused** (long press)

### 3. Added Marquee CSS Animation (`globals.css`)
- Added `@keyframes marquee` animation (translateX 0% → -50%)
- Added `.animate-marquee` class with 12s linear infinite loop
- This enables the smooth scrolling text effect for both PostCard and Story music bars

### 4. Posts API (`/api/posts/route.ts`)
- **Verified already correct**: Uses `select('*')` which returns all columns including `music_title`, `music_artist`, `music_video_id`
- POST endpoint correctly accepts and stores music fields
- No changes needed

### Files Modified
1. `/home/z/my-project/src/components/nexus/home-feed.tsx` — New MusicBar component, replaced old music bar in PostCard
2. `/home/z/my-project/src/components/nexus/story-viewer.tsx` — Enhanced music playback, autoplay, YouTube iframe, enhanced indicator
3. `/home/z/my-project/src/app/globals.css` — Added marquee keyframe animation
