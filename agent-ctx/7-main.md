# Task 7 - Open Reels/Shorts from Profile/Search + Fix music on stories/posts

## Summary
Completed both Task A and Task B with all lint checks passing.

## Task A Changes
- **profile-screen.tsx**: Video posts in grid now navigate to Shorts/Reels player with postId instead of home
- **reels-screen.tsx**: Reads selectedPostId from app store, scrolls to matching reel, clears selectedPostId after
- **search-screen.tsx**: Explore grid and search results video posts navigate to reels with postId (was just `navigateTo('reels')` without postId)
- **app-store.ts**: No changes needed - already supports `data?.postId` → `selectedPostId`

## Task B Changes
- **upload-screen.tsx**: Added complete music picker (MusicTrack interface, trending fetch, search, dropdown UI) for both post and story modes
- **home-feed.tsx**: Added music_title/music_artist to Post interface; added animated music info bar with equalizer bars below comments; clicking opens YouTube
- **posts API**: Updated to accept and store music_video_id, music_title, music_artist
- **supabase-helpers.ts**: Added music columns to posts table schema
- **init-db/route.ts**: Added ALTER TABLE for music columns with IF NOT EXISTS checks

## Files Modified
1. src/components/nexus/profile-screen.tsx
2. src/components/nexus/reels-screen.tsx
3. src/components/nexus/search-screen.tsx
4. src/components/nexus/upload-screen.tsx
5. src/components/nexus/home-feed.tsx
6. src/app/api/posts/route.ts
7. src/lib/supabase-helpers.ts
8. src/app/api/init-db/route.ts
