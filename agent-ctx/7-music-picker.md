# Task 7 - Instagram-like Music Picker Implementation

## Task
Create Instagram-like Music Selection System with Filters and Effects

## Work Done

### 1. Created `/src/components/nexus/music-picker.tsx`
- Full-screen Instagram-style music picker overlay component
- Genre tabs: "For You", "Trending", "Nepali", "Bollywood", "Pop", "Romantic", "Devotional"
- Animated tab indicator using framer-motion layoutId
- Search bar with magnifying glass, clear button, 400ms debounce
- Song list with album art (12x12), truncated titles, play preview overlay, animated equalizer, selected checkmark
- Preview playback via hidden YouTube iframe (autoplay=1&start=X&end=X+15)
- Bottom panel with effects chips (Original, Reverb, Lo-Fi, Bass Boost, Acoustic, Nightcore)
- Start time slider (0-30s range)
- "Done" button confirms selection with effect and startTime

### 2. Updated `/src/components/nexus/story-create-screen.tsx`
- Removed inline music picker state, functions, and useEffect
- Replaced dropdown with button → full-screen MusicPicker overlay
- Added handleMusicSelect() callback
- Music indicator shows effect name

### 3. Updated `/src/components/nexus/upload-screen.tsx`
- Same cleanup: removed inline music picker code
- Both post and story mode use MusicPicker overlay
- Renamed uploadWithProgress to uploadWithProgressHelper

### 4. Lint
- Passes clean with no errors

## Key Files Changed
- `/src/components/nexus/music-picker.tsx` (NEW)
- `/src/components/nexus/story-create-screen.tsx` (MODIFIED)
- `/src/components/nexus/upload-screen.tsx` (MODIFIED)
