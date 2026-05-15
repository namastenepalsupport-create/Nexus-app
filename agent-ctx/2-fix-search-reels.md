# Task 2 - Fix Search Section and Reels Section

## Agent: full-stack-developer

## Summary

Fixed three categories of issues across the Nexus social media app:

### A. Search API Fixes (`/src/app/api/search/route.ts`)
- **Bug fix**: Changed `type.eq.${query}` to `media_type.eq.${query}` — the column name is `media_type`, not `type`
- **Feature**: When no query parameter is provided, the API now returns all posts (up to 30) and extracted hashtags for the Explore tab, instead of returning a 400 error

### B. Search Screen Fixes (`/src/components/nexus/search-screen.tsx`)
- Added `explorePosts` and `exploreLoading` state
- Added `useEffect` to fetch all posts from `/api/search` (no query) on initial load
- Replaced placeholder empty squares with real post images/videos/captions
- Added loading skeleton with `animate-pulse` animation
- Added empty state message when no posts exist

### C. Reels Screen Fixes (`/src/components/nexus/reels-screen.tsx`)
- Removed reel counter (`1/2` display at top-right)
- Removed "Trending Music" section (both in empty state and scroll container)
- Removed `songs` state, `fetchMusic` function, and `fetchMusic()` call
- Removed progress bar at top of reels
- Removed unused `reelRefs` ref and `BookmarkIcon` import
- Added mute/unmute button overlay on each ReelItem:
  - Positioned at bottom-right, below the action buttons
  - Uses `globalAudioMuted` and `toggleGlobalMute` from `useAppStore`
  - Video muted state syncs with `globalAudioMuted` (not just `isActive`)
  - Animated icon transition (rotate + scale) like Facebook's mute button

## Files Modified
- `/src/app/api/search/route.ts`
- `/src/components/nexus/search-screen.tsx`
- `/src/components/nexus/reels-screen.tsx`

## Verification
- `bun run lint` passes with no errors
- Dev server compiles successfully
