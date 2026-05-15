---
Task ID: 1
Agent: Main Agent
Task: Fix incoming call UI, video call streaming, and calling/ringing experience

Work Log:
- Read and analyzed all call-related components: call-overlay.tsx, use-webrtc.ts, call-service/index.ts, call-context.tsx, app-shell.tsx, messages-screen.tsx
- Updated signaling server (call-service) to support profile images, full names, call rejection, and reason-based call ending
- Updated use-webrtc hook with: callerProfileImage state, targetProfileImage param for startCall, call timeout (45s no-answer), rejected state, better video constraints (1280x720@30fps), disconnected state recovery with 5s timeout
- Updated call-context.tsx to expose callerProfileImage and updated startCall signature
- Rewrote call-overlay.tsx with: profile image display on all call states, background blur with caller image, no-answer and rejected states, ringing animation with duration, self-video preview during outgoing video calls, mirror effect for front camera, separate audio ref for audio calls
- Updated app-shell.tsx incoming call banner with: profile image, background blur, video/audio call type icons
- Updated messages-screen.tsx to pass caller and target profile images when starting calls
- Fixed syntax errors in onClick handlers
- All lint passes, compilation successful

Stage Summary:
- Incoming call UI now shows caller's profile picture with blur background
- Video calls use optimized constraints (1280x720@30fps) with proper self-preview and mirror effect
- Calling experience includes: ringing animation with duration, 45s timeout (no-answer state), call declined state, auto-disconnect on rejection
- Signaling server supports profile images, call rejection events, and reason-based call ending
- Both services running (Next.js on :3000, call service on :3003)

---
Task ID: 3+4
Agent: General Purpose Agent
Task: Add notification badge counts and message badge counts to app header

Work Log:
- Read worklog.md and app-shell.tsx to understand current state
- Added `useState` to React import (was missing, only `useEffect` and `useCallback` were imported)
- Added `unreadNotifications` and `unreadMessages` state variables (initialized to 0)
- Implemented `fetchUnreadCounts` callback that:
  - Fetches `/api/notifications?userId=...` and filters unread notifications by `!n.read`
  - Fetches `/api/messages?userId=...` and sums `unreadCount` across all conversations
  - Each fetch is wrapped in its own try/catch so one failure doesn't block the other
- Added polling `useEffect` that calls `fetchUnreadCounts` on mount and every 15 seconds when user is authenticated
- Updated HeartIcon (notifications) button with red badge showing count (caps at "99+")
- Updated MessageIcon (messages) button with red badge showing count (caps at "99+")
- Badge styling: absolute positioned, red-500 background, white bold text, rounded-full, Instagram-style
- Build verified successfully with `npx next build`

Stage Summary:
- Header now displays unread notification count badge on HeartIcon button
- Header now displays unread message count badge on MessageIcon button
- Badges auto-refresh every 15 seconds via polling
- Badges only appear when count > 0, with "99+" cap for large counts

---
Task ID: 5
Agent: Sub Agent
Task: Fix double-tap like dedup

Work Log:
- Read home-feed.tsx, api/likes/route.ts, and create-notification.ts
- Added `likingPostRef` (Set<string>) to HomeFeed component to prevent concurrent like API calls for the same post
- Modified `handleLike` to check `likingPostRef` before processing, add postId to the set, and remove it after a 1-second delay in a `finally` block
- Updated `create-notification.ts` dedup query to include `reference_id` for 'like' and 'comment' notification types, so that liking different posts by the same actor creates separate notifications rather than updating an unrelated one

Stage Summary:
- Client-side: Rapid double-taps no longer cause duplicate like API calls (likingPostRef guard with 1s cooldown)
- Server-side: Notification dedup now considers reference_id for like/comment types, preventing cross-post notification merging and ensuring one notification per user per liked post

---
Task ID: 2
Agent: Sub Agent
Task: Add call sounds to call overlay and app-shell incoming call banner

Work Log:
- Read worklog.md, call-overlay.tsx, and app-shell.tsx to understand current code structure
- Verified sound files exist: public/sounds/ringtone.wav and public/sounds/calling.wav
- Added `callingSoundRef` (useRef<HTMLAudioElement | null>) to call-overlay.tsx
- Added useEffect in call-overlay.tsx that plays /sounds/calling.wav (looping) when callState === 'outgoing', and stops/resets it on any other state
- Cleanup function in the effect pauses and resets the calling sound on unmount
- Added `useRef` to React import in app-shell.tsx (was missing)
- Added `ringtoneRef` (useRef<HTMLAudioElement | null>) to app-shell.tsx
- Added useEffect in app-shell.tsx that plays /sounds/ringtone.wav (looping) when callState === 'incoming', and stops/resets it on any other state
- Ringtone placed in app-shell.tsx (not call-overlay.tsx) because CallOverlay is not rendered during 'incoming' state — only the banner is shown
- Cleanup function in the effect pauses and resets the ringtone on unmount
- Type-check passed (no new errors introduced; pre-existing errors in unrelated files)

Stage Summary:
- Incoming call ringtone plays in app-shell.tsx when the incoming call banner is shown, stops when call is answered/rejected
- Outgoing calling sound plays in call-overlay.tsx when making a call, stops when call connects/ends/is rejected
- Both sounds loop continuously until their respective call states change
- No duplicate ringtone — ringtone is only in app-shell.tsx since CallOverlay isn't rendered for incoming calls
---
Task ID: 1
Agent: Main Agent
Task: Fix video/reel upload failed error

Work Log:
- Investigated upload failure - found /api/upload route was completely missing
- Multiple components (upload-screen, story-create-screen, messages-screen, profile-screen) all POST to /api/upload but no route existed
- Created /api/upload/route.ts with full Supabase Storage upload support
- Supports buckets: images, videos, stories, avatars, audio
- Validates MIME types per bucket, file size (100MB max)
- Auto-creates storage buckets if they don't exist
- Handles RLS/permission errors with retry logic
- Returns public URL after successful upload
- Tested with real file upload - working correctly

Stage Summary:
- Created /api/upload/route.ts - was the root cause of all upload failures
- Upload now works for posts, stories, reels, profile pictures, and voice messages
- Lint passes, dev server compiles correctly
