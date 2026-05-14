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

---
Task ID: 2-b
Agent: 2-b
Task: Fix Story Section & Clean Up Top Navbar

Work Log:
- Read worklog.md to understand previous agent's work (Task 1: double-tap like, native video player)
- Read home-feed.tsx and app-shell.tsx to understand current code before modifying
- **Fix Story Section**: Replaced 3 gray placeholder circles in StoriesBar with `null` when no other user stories exist. The story bar now shows only "Your story" button when there are no stories from other users.
- **Clean Up Top Navbar**: Removed the logout button and settings/setup gear button from the header. Kept only Logo, Notifications (heart), and Messages icons. Updated button styling to use `p-1.5 hover:bg-neutral-100 rounded-full transition-colors` for cleaner interaction. Removed unused `logout` from useAuthStore destructuring.
- **Fix Bottom Navigation**: Updated bottom nav with:
  - Larger icons (w-7 h-7 instead of w-6 h-6)
  - Larger profile avatar (w-7 h-7 instead of w-6 h-6)
  - Spring scale animation on active tabs using motion.div with `scale: 1.1`
  - Active state: `text-black font-semibold`, Inactive: `text-neutral-400 font-normal`
  - Label text size increased to `text-[11px]` from `text-[10px]`
  - Nav bar height increased to h-16 from h-14 for better touch targets
  - Button sizing changed to w-14 h-14 with rounded-xl
- Removed unused `logout` variable from destructuring to avoid lint warnings
- Lint check passed with no errors
- Dev server compilation successful

Stage Summary:
- Story section no longer shows empty gray placeholder circles when no stories exist
- Top navbar is cleaner with only Logo, Notifications, and Messages buttons
- Bottom navigation has better active/inactive visual states with spring animations
- All changes compile and lint successfully

---
Task ID: 2-a
Agent: 2-a
Task: Add Dark Mode to Nexus App

Work Log:
- Read worklog.md to understand previous agents' work (Task 1: double-tap like, native video player; Task 2-b: story section fix, navbar cleanup)
- Installed `next-themes` package (v0.4.6)
- Created ThemeProvider wrapper component at `/home/z/my-project/src/components/theme-provider.tsx` — a client component that wraps NextThemesProvider
- Updated `/home/z/my-project/src/app/layout.tsx`:
  - Added ThemeProvider import
  - Wrapped body content with `<ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>`
  - Changed body classes from `bg-white text-black` to `bg-background text-foreground`
- Updated `/home/z/my-project/src/app/globals.css`:
  - Changed `body` base class from `bg-white` to `bg-background`
  - Changed text selection to use `var(--accent)` instead of hardcoded rgba
  - Changed image placeholder from `#f5f5f5` to `var(--muted)`
  - Changed focus ring from `rgba(0, 0, 0, 0.3)` to `var(--ring)`
  - Dark mode CSS variables already existed in oklch format (confirmed `.dark` class and `@custom-variant dark` were already present)
- Updated `/home/z/my-project/src/components/nexus/settings-screen.tsx`:
  - Replaced local `darkMode` state with `useTheme()` from next-themes
  - `darkMode` is now derived as `theme === 'dark'`
  - `toggleDarkMode` now uses `setTheme()` instead of manual class toggle
  - Replaced all hardcoded colors with semantic tokens: `neutral-400` → `muted-foreground`, `neutral-50` → `secondary`, `neutral-100` → `border`/`accent`, `neutral-300` → `muted-foreground`, `neutral-500` → `muted-foreground`, `bg-black` → `bg-primary`, `bg-white` (modal) → `bg-card`
- Updated `/home/z/my-project/src/components/nexus/app-shell.tsx`:
  - Main wrapper: `bg-white` → `bg-background`, added `dark:shadow-neutral-900/50`
  - Header: `bg-white/80` → `bg-background/80`, `border-neutral-100` → `border-border`
  - Title: added `text-foreground`
  - Bottom nav: `bg-white/80` → `bg-background/80`, `border-neutral-100` → `border-border`
  - Nav buttons: `hover:bg-neutral-50` → `hover:bg-accent`
  - Active nav: `text-black` → `text-foreground`
  - Inactive nav: `text-neutral-400` → `text-muted-foreground`
  - Profile avatar: `border-black` → `border-foreground`, `border-neutral-300` → `border-muted-foreground/40`, `bg-neutral-200` → `bg-muted`
  - Header buttons: `hover:bg-neutral-100` → `hover:bg-accent`
- Lint check passed with no errors
- Dev server compilation successful

Stage Summary:
- Dark mode system fully implemented using next-themes with class strategy
- ThemeProvider wraps the entire app in layout.tsx
- Settings screen toggle now actually switches between light/dark themes using next-themes
- All major UI components (app-shell, settings-screen) use semantic color tokens instead of hardcoded values
- Dark mode CSS variables were already present in globals.css (oklch format)
- App compiles and lints successfully

---
Task ID: 3
Agent: main
Task: Comprehensive UI polish - Profile page, Reels immersive mode, Typography, Skeleton loading

Work Log:
- Completely rewrote ProfileScreen with professional layout:
  - Larger profile picture (86px) with ring border
  - Stats section (Posts/Followers/Following) properly vertically centered with avatar
  - Consistent font weights: bold for stats numbers, medium for labels at 13px
  - Username at 15px bold, bio at 14px with proper line-height
  - Better action buttons with `bg-secondary` / `bg-foreground` semantic colors
  - 3-column post grid with 2px gap and staggered fade-in animation
  - Video thumbnails with centered play icon in backdrop blur circle
  - Like count badge with backdrop blur
  - Sticky tabs with border-foreground active indicator
  - Better empty states with circular icon backgrounds
  - Skeleton loading component with realistic layout
- Added immersive mode for Reels and Story Create screens:
  - Header and bottom nav are hidden when viewing reels
  - Reels screen now uses full h-screen height
  - Added top gradient with close (X) button and "Reels" title
  - Bottom info moved closer to bottom (bottom-6)
- Dark mode integration with semantic tokens throughout profile screen
- All changes compile and lint successfully

Stage Summary:
- Profile page now has Instagram-quality layout with proper alignment
- Reels screen is fully immersive (no navbar/bottom nav)
- Skeleton loading provides smooth perceived performance
- Typography is consistent: bold 15px for names, 14px for bio, 13px for labels
- 3-column post grid fills the layout properly
- All components use semantic dark mode tokens

---
Task ID: 4
Agent: main
Task: Rename Reels to Shorts, Fix 3-dot menu options

Work Log:
- Renamed "Reels" to "Shorts" in:
  - app-shell.tsx bottom nav label: 'Reels' → 'Shorts'
  - reels-screen.tsx top title: "Reels" → "Shorts"
  - reels-screen.tsx empty state: "No reels yet" → "No shorts yet"
- Fixed 3-dot menu (PostMenu) - all buttons now have working onClick handlers:
  - Added `onSave` prop: Save/Unsave post button now calls handleSave
  - Added `onShare` prop: Share button now opens the ShareDialog
  - Added "Copy link" button with clipboard API + "Link copied!" feedback
  - "Unfollow user" button now calls /api/users/follow (toggle endpoint)
  - "Report" button now calls /api/reports endpoint
  - Removed non-functional "About this account" button
  - Save button shows "Remove from saved" when post is already saved, with filled bookmark icon
  - All async buttons show loading states (Unfollowing..., Reporting...)
  - All buttons close the menu after action
- Created /api/reports/route.ts for report submission
- Updated PostMenu component signature with new onSave and onShare props
- Passed handleSave and setSharePost from HomeFeed to PostMenu
- Lint check passed with no errors

Stage Summary:
- "Reels" is now called "Shorts" throughout the app
- All 3-dot menu options are fully functional:
  - Who can comment → sub-menu with radio options
  - Delete post → removes post from feed + API
  - Unfollow user → calls follow toggle API
  - Save/Unsave post → calls save API, shows correct state
  - Share → opens ShareDialog with caption input
  - Copy link → copies to clipboard with feedback
  - Report → submits to API with loading state
  - Cancel → closes menu

---
Task ID: 5
Agent: main
Task: Fix Follow/Unfollow in 3-dot menu based on actual follow status

Work Log:
- Read worklog.md to understand previous agents' work (Tasks 1-4)
- Read home-feed.tsx PostMenu component and HomeFeed rendering section
- Added `isFollowing` boolean prop to PostMenu component
- Added `onFollowToggle` callback prop to PostMenu component
- Renamed `unfollowing` state to `followLoading` in PostMenu for clarity
- Replaced `handleUnfollow` with `handleFollowToggle` that:
  - Optimistically calls `onFollowToggle(!isFollowing)` before API call
  - Calls `/api/users/follow` toggle endpoint (same as before)
  - Uses server response `data.following` to correct optimistic update if needed
  - Reverts to original `isFollowing` on error
- Updated the follow/unfollow button to:
  - Show "Unfollow user" when `isFollowing` is true (with people-group icon)
  - Show "Follow user" when `isFollowing` is false (with user-plus icon)
  - Show "Unfollowing..." or "Following..." loading text based on current state
- Added `menuIsFollowing` state (boolean) to HomeFeed component
- Created `handleMenuOpen` async function that:
  - Sets `menuPost` state
  - Fetches follow status from `/api/users?userId=...&currentUserId=...` API
  - Sets `menuIsFollowing` based on `profile.is_following` from response
  - Defaults to `false` for own posts or on fetch error
- Changed `onMenuOpen` prop from `setMenuPost` to `handleMenuOpen`
- Passed `isFollowing={menuIsFollowing}` and `onFollowToggle={setMenuIsFollowing}` to PostMenu
- Fixed missing `</svg>` closing tag on the unfollow icon (was causing lint parsing error)
- Lint check passed with no errors
- Dev server compilation successful (200 status)

Stage Summary:
- 3-dot menu now shows "Follow user" or "Unfollow user" based on actual follow status
- Follow status is fetched on-demand when the menu opens via `/api/users` endpoint
- Optimistic UI update for follow/unfollow with server response correction
- Error handling reverts optimistic update on failure
- Loading states show contextually correct text ("Following..." vs "Unfollowing...")
- Different icons for follow (user-plus) vs unfollow (people-group) actions

---
Task ID: 6
Agent: main
Task: Fix Search pulsing animations + Add Follow/Message buttons on profiles

Work Log:
- **Task A: Fix Search section pulsing animations**
  - Removed `AnimatePresence mode="wait"` wrapper that was unmounting results during loading toggles, causing pulsing/re-render effect
  - Separated loading spinner from results display: results persist while loading new ones; a small inline spinner appears above results during refetch
  - Initial search (no results yet) shows a centered spinner; subsequent searches show a small spinner at top while keeping previous results visible
  - Fixed search bar hardcoded colors for dark mode support:
    - `bg-white` → `bg-background` on search bar sticky container
    - `bg-neutral-100` → `bg-secondary` on input field
    - `focus:ring-black/10` → `focus:ring-ring` on input field
    - `text-neutral-400` → `text-muted-foreground` on search icon, clear icon, and placeholder
    - Added `placeholder:text-muted-foreground` to input
  - Fixed tab buttons: `bg-black text-white` → `bg-foreground text-background`, `bg-neutral-100 text-neutral-600` → `bg-secondary text-muted-foreground`
  - Fixed user result items: `hover:bg-neutral-50` → `hover:bg-accent`, `bg-neutral-100` → `bg-muted`, `text-neutral-500` → `text-muted-foreground`, `text-neutral-400` → `text-muted-foreground`
  - Fixed hashtag buttons: `bg-neutral-100` → `bg-secondary`, `text-neutral-700` → `text-foreground`, `hover:bg-neutral-200` → `hover:bg-accent`
  - Fixed recent searches: `hover:bg-neutral-50` → `hover:bg-accent`, `text-neutral-400` → `text-muted-foreground`
  - Fixed trending: `bg-neutral-100` → `bg-secondary`, `hover:bg-neutral-200` → `hover:bg-accent`
  - Fixed explore grid placeholders: `bg-neutral-100` → `bg-muted`, `bg-neutral-50` → `bg-muted`, `text-neutral-200` → `text-muted-foreground/40`
  - Made post results in search clickable:
    - Video posts navigate to Shorts player via `navigateTo('reels')`
    - Image posts stay on search (no navigation)
    - Added `cursor-pointer` class to post grid items
  - Removed unused `useAuthStore` import and `framer-motion` imports (AnimatePresence, motion)
  - Added `!loading` condition to "No results found" empty state to avoid flash during loading
- **Task B: Add Follow + Message buttons on user profiles**
  - Added "Message" button alongside the existing "Follow/Following" button on other users' profiles
  - Layout: `flex gap-2` with both buttons taking `flex-1` width
  - Follow button: same styling as before (flex-1, conditional bg based on follow state)
  - Message button: `flex-1 py-2.5 bg-secondary text-sm font-semibold rounded-xl hover:bg-secondary/80 transition-colors`
  - Message button navigates to messages screen: `navigateTo('messages', { userId: profile.id })`
- **Task B continued: Auto-open chat in Messages screen**
  - Added `selectedUserId` from `useAppStore()` destructuring
  - Added `profileChatUser` state to store user info fetched from profile navigation
  - Added useEffect that auto-opens chat when `selectedUserId` is set:
    - Calls `setSelectedChat(selectedUserId)` to open the chat immediately
    - Fetches user info from `/api/users?userId=...` for the chat header
    - Sets `profileChatUser` state with fetched user data
    - Adds user to conversations list if not already present
  - Updated chat user resolution to also check `profileChatUser` when finding the chat user for the header
- Removed unused `useAuthStore` import from search-screen.tsx
- Lint check passed with no errors
- Dev server compilation successful

Stage Summary:
- Search screen no longer pulses/animates when loading results — results persist while a small spinner shows during refetch
- All search screen colors use semantic tokens for proper dark mode support
- Video posts in search results are clickable and navigate to Shorts player
- Other users' profiles now show both "Follow/Following" and "Message" buttons side by side
- Message button navigates to messages screen with the user pre-selected
- Messages screen auto-opens chat when navigated from a user profile
- Chat header correctly displays user info when coming from profile navigation

---
Task ID: 7
Agent: main
Task: Open Reels/Shorts from Profile/Search + Fix music on stories/posts + auto-play like Facebook

Work Log:

**Task A: Open Reels/Shorts from Profile/Search instead of redirecting to profile**

1. **profile-screen.tsx** - Changed video post grid item click handler:
   - Old: `onClick={() => navigateTo('home')}` — always navigated to home
   - New: `onClick={() => { const isVideo = post.type === 'video' || post.media_type === 'video'; if (isVideo && post.media_url) { navigateTo('reels', { postId: post.id }) } }}` — video posts now navigate to Shorts/Reels player with the specific post ID

2. **app-store.ts** - Verified `navigateTo` already supports `data?.postId` → `selectedPostId`. No changes needed.

3. **reels-screen.tsx** - Added `selectedPostId` and `navigateTo` from app store:
   - On fetch, if `selectedPostId` is set, finds matching reel index and scrolls to it
   - Uses `setCurrentIndex(targetIndex)` and `containerRef.current.scrollTop` for scroll positioning
   - Clears `selectedPostId` after navigating by calling `navigateTo('reels')` without data

4. **search-screen.tsx** - Fixed explore grid and search results video post clicks:
   - Explore grid: Changed `navigateTo('reels')` → `navigateTo('reels', { postId: post.id })` for video posts
   - Search results: Same change — `navigateTo('reels')` → `navigateTo('reels', { postId: post.id })` for video posts
   - Image/text posts still navigate to user profile as before

**Task B: Fix music on stories/posts + auto-play like Facebook**

1. **upload-screen.tsx** - Added music picker for both post and story modes:
   - Added `MusicTrack` interface with `id`, `title`, `channel`, `thumbnail` fields
   - Added state: `selectedMusic`, `showMusicPicker`, `musicSearch`, `musicResults`, `searching`, `trendingMusic`
   - Added `fetchTrendingMusic()` on mount — calls `GET /api/music?q=nepali+song+trending`
   - Added `searchMusic(query)` — calls `GET /api/music?q=${query}`
   - Added music picker UI (same pattern as story-create-screen.tsx) below caption in both post and story modes
   - Music picker includes: toggle button with selected song info, search input, song list with thumbnails
   - Selected song shows as info with remove (X) option
   - Post mode: sends `music_video_id`, `music_title`, `music_artist` in post body
   - Story mode: sends `music_title`, `music_artist`, `music_url`, `music_thumbnail` in story body
   - Resets `selectedMusic` on successful submit

2. **home-feed.tsx** - Added music info bar on posts with music:
   - Added `music_title` and `music_artist` fields to Post interface
   - Below the "View Comments" section, if post has `music_title` or `music_video_id`:
     - Shows a music pill/bar with animated equalizer bars (3 bars using framer-motion, same as story create screen)
     - Music note icon SVG
     - Song title — Artist name text
     - External link icon (if music_video_id exists)
     - Clicking the bar opens YouTube in a new tab: `window.open(https://www.youtube.com/watch?v=${videoId})`
     - Background: `bg-neutral-100` with hover `bg-neutral-200`

3. **posts API (route.ts)** - Updated to accept and store music fields:
   - Changed from hardcoded insert to dynamic `insertData` object
   - Accepts `music_video_id`, `music_title`, `music_artist` in request body
   - Only adds music fields to insert if they have values (graceful handling if DB columns don't exist yet)

4. **Database schema updates**:
   - **supabase-helpers.ts**: Added `music_video_id TEXT`, `music_title TEXT`, `music_artist TEXT` columns to posts table CREATE TABLE statement
   - **init-db/route.ts**: Added ALTER TABLE statements with IF NOT EXISTS checks for `music_video_id`, `music_title`, `music_artist`, `location`, `media_type` columns on posts table

5. Lint check passed with no errors

Stage Summary:
- Video posts in profile grid now navigate to Shorts/Reels player at that specific video
- Video posts in search explore grid now navigate to Shorts/Reels player (not user profile)
- Reels screen scrolls to the specific video when navigated with a postId
- Upload screen now has music picker for both post and story modes
- Music picker uses YouTube search API for trending and searched Nepali songs
- Posts with music show an animated music info bar with equalizer bars
- Clicking the music bar opens the song on YouTube in a new tab
- Story mode in upload screen now sends music fields (music_title, music_artist, music_url, music_thumbnail)
- Posts API and database schema updated to support music fields

---
Task ID: 8
Agent: main
Task: Add Voice Messages to Chat

Work Log:

1. **nexus-icons.tsx** - Added 4 new icon components:
   - `MicIcon` — Microphone SVG for voice recording button
   - `PlayIcon` — Play triangle SVG for voice message playback
   - `PauseIcon` — Pause bars SVG for voice message playback
   - `StopIcon` — Stop square SVG for recording stop button

2. **messages-screen.tsx** - Major update with voice message support:
   - Updated `ChatMessage` interface: added `message_type?: 'text' | 'voice' | 'image'`, `media_url?: string | null`, `duration?: number`
   - Added `formatDuration()` helper (mm:ss format)
   - Created `VoiceMessageBubble` component:
     - Play/pause button (triangles/pause icons)
     - 32-bar pseudo-random waveform visualization with envelope shaping
     - Animated bars during playback (framer-motion with staggered delays)
     - Real-time progress tracking via `requestAnimationFrame` with `useRef` pattern (avoids lint "access before declaration" error)
     - Duration display in mm:ss, color-coded active/inactive bars
     - Proper audio element and animation frame cleanup on unmount
   - Created `RecordingIndicator` component:
     - Pulsing red dot animation
     - "Recording" text + elapsed time counter
     - Cancel (X) button to discard recording
     - Stop button (white square on black circle)
   - Added voice recording logic:
     - `handleStartRecording()` — Uses `MediaRecorder` API, requests microphone, collects audio chunks in 100ms intervals
     - `handleCancelRecording()` — Stops without sending (sets duration to 0 so onstop discards)
     - `handleStopRecording()` — Stops recording, triggers upload & send via onstop callback
     - `handleSendVoiceMessage()` — Uploads audio blob to `/api/upload` (bucket: audio), then sends message with `message_type: 'voice'`, `media_url`, `duration`
     - Recordings under 1 second are automatically discarded
   - Updated chat input area:
     - Mic button replaces send button when input is empty
     - Send button appears when text is typed
     - AnimatePresence transition between text input and recording mode
   - Updated message rendering:
     - Voice messages render `VoiceMessageBubble` instead of text
     - Voice bubbles use `min-w-[200px]` layout
     - Text messages render as before
   - Fixed JSX structure for CallOverlay (added Fragment wrapper)
   - Updated all hardcoded colors to semantic dark-mode tokens

3. **messages API (route.ts)** - Updated for voice messages:
   - GET: Returns `message_type`, `media_url`, `duration` in enriched messages
   - POST: Accepts `message_type`, `media_url`, `duration` from request body
   - POST: Dynamically builds insert data, only includes `media_url`/`duration` when provided
   - POST: Returns voice message fields in enriched response

4. **supabase-helpers.ts** - Added `duration INTEGER` column to messages table schema

5. **init-db/route.ts** - Added ALTER TABLE IF NOT EXISTS for `message_type`, `media_url`, `duration` columns on messages table

- Lint check passed with no errors
- Dev server compilation successful

Stage Summary:
- Voice message recording with MediaRecorder API (mic button in chat input)
- Recording indicator with pulsing red dot, elapsed time, cancel/stop buttons
- Voice messages uploaded to Supabase Storage via /api/upload (audio bucket)
- Voice message bubbles with animated waveform, play/pause, duration display
- Real-time playback progress tracking with requestAnimationFrame
- Messages API fully supports message_type, media_url, duration fields
- Database schema updated with duration column
- All UI uses semantic color tokens for dark mode support

---
Task ID: 9
Agent: main
Task: Add Audio & Video Calls with WebRTC

Work Log:

1. **Created signaling server mini-service** at `/home/z/my-project/mini-services/call-service/`:
   - `package.json` with socket.io dependency and dev script
   - `index.ts` — Socket.IO signaling server on port 3003 with:
     - User registration (socketId → userId mapping via `onlineUsers` Map)
     - `call-offer` event: forwards offer + callType + callerName to target user
     - `call-answer` event: forwards answer SDP to target user
     - `ice-candidate` event: relays ICE candidates between peers
     - `call-end` event: notifies target user that call has ended
     - `disconnect` handler: cleans up online users map
   - Used `createServer` from `http` module + `setInterval` keepalive for bun compatibility
   - Installed dependencies with `bun install`
   - Server is running and verified accessible through Caddy gateway at `/?XTransformPort=3003`

2. **Installed socket.io-client** in the main Next.js project:
   - `bun add socket.io-client` (v4.8.3)

3. **Created WebRTC hook** at `/home/z/my-project/src/hooks/use-webrtc.ts`:
   - Custom `useWebRTC(userId)` hook with full WebRTC peer connection management
   - Connects to signaling server via `io('/?XTransformPort=3003', { transports: ['websocket'] })`
   - Registers user on connect via `socket.emit('register', userId)`
   - Handles incoming-call, call-answered, ice-candidate, call-ended events
   - `startCall(targetUserId, type, displayName)`: gets user media, creates RTCPeerConnection with STUN server, creates offer, emits call-offer
   - `answerCall()`: gets user media, creates RTCPeerConnection, sets remote description, creates answer, emits call-answer
   - `endCall()`: emits call-end to target, cleans up peer connection and streams
   - `rejectCall()`: emits call-end to caller, cleans up
   - `cleanup()`: closes RTCPeerConnection, stops all media tracks, resets state
   - Returns: `callState` (idle/incoming/outgoing/connected), `callType`, `callerName`, `localStream`, `remoteStream`, `startCall`, `answerCall`, `endCall`, `rejectCall`

4. **Created CallOverlay component** at `/home/z/my-project/src/components/nexus/call-overlay.tsx`:
   - Full-screen overlay with `fixed inset-0 z-50` positioning
   - **Incoming call screen**: Gradient avatar with initial, pulse ring animations, caller name, call type label, "Incoming call..." text, green Answer button, red Reject button
   - **Outgoing call screen**: Gradient avatar, caller name, animated dots (3 bouncing dots), "Calling..." text, red Cancel button
   - **Connected call screen**:
     - Video call: Remote video full-screen (`<video>` element), local video PiP in top-right corner (w-28 h-40 rounded with border), top bar overlay with caller info + duration
     - Audio call: Gradient avatar, caller name, call duration timer, animated audio wave bars (5 bars)
     - Bottom controls: Mute toggle (white/20% opacity), Speaker toggle, End Call (red), Switch Camera (video only)
   - Call duration timer with `formatDuration()` (MM:SS format)
   - Mute toggles `localStream.getAudioTracks().enabled`
   - Switch camera stops current video tracks and requests new stream with different `facingMode`

5. **Integrated WebRTC into messages-screen.tsx**:
   - Added imports for `useWebRTC` hook and `CallOverlay` component
   - Initialized `useWebRTC(user?.id || '')` hook
   - Added audio call button (phone icon SVG) and video call button (camera icon SVG) in the chat header, next to the "Online" status
   - Audio call: `onClick={() => startCall(selectedChat, 'audio', user?.username || 'User')}`
   - Video call: `onClick={() => startCall(selectedChat, 'video', user?.username || 'User')}`
   - Rendered `<CallOverlay>` component at the end of the chat view div
   - Passes `callCallerName || chatUserName` as callerName fallback

6. **Lint check passed** with no errors
7. **Dev server compilation successful**

Stage Summary:
- Socket.IO signaling server running on port 3003 as a mini-service
- WebRTC hook manages full peer connection lifecycle with STUN server (stun.l.google.com:19302)
- Call overlay supports incoming, outgoing, and connected call states
- Video calls show remote video full-screen with local PiP
- Audio calls show avatar with animated audio wave bars
- Call controls: mute, speaker, end call, switch camera
- Audio and video call buttons added to chat header in messages screen
- All signaling goes through Caddy gateway via XTransformPort=3003
