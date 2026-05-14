---
Task ID: 1
Agent: main
Task: Fix WebRTC RTCPeerConnection m-line order error

Work Log:
- Identified root cause: In `answerCall()`, local tracks were added BEFORE `setRemoteDescription(offer)`, causing the answer's m-line order to differ from the offer's
- Rewrote `use-webrtc.ts` with the correct signaling flow: set remote description first, then add tracks
- Added `addTracksInOrder()` helper that sorts tracks (audio before video) for consistent m-line ordering
- Added multiple STUN servers for better ICE connectivity
- Added `oniceconnectionstatechange` handler with `restartIce()` for failed connections
- Added signaling state check before setting remote answer
- Fixed camera switch in `call-overlay.tsx` to properly replace tracks instead of creating new streams
- Updated call signaling server already running on port 3003

Stage Summary:
- WebRTC m-line order error FIXED - the key change is setting remote description before adding tracks in `answerCall()`
- Multiple STUN servers added for better connectivity
- ICE restart on connection failure
- Camera switch now properly replaces video track in existing stream

---
Task ID: 3
Agent: main
Task: Global Incoming Call Banner + WebRTC SDP Fix

Work Log:
- Fixed WebRTC SDP m-line mismatch: replaced addTrack with transceiver.sender.replaceTrack in answerCall
- Added offerToReceiveAudio/offerToReceiveVideo to startCall offer options
- Created CallProvider + useCall context for centralized call state
- Added global incoming call banner in AppShell (appears on all screens)
- Moved CallOverlay from MessagesScreen to AppShell (for outgoing/connected states)
- Updated page.tsx to wrap with CallProvider

Stage Summary:
- WebRTC SDP m-line mismatch FIXED - answerCall uses existing transceivers
- Global incoming call banner works on ALL screens
- Call state centralized via React context

---
Task ID: 4
Agent: main
Task: Fix Notifications - Auto-Read + Dedupe Follow/Unfollow Spam

Work Log:
- Added auto-mark-all-read after 1.5s delay when NotificationsScreen mounts with unread notifications
- Added follow notification deduplication in GET /api/notifications: groups by actor_id, keeps only latest per actor, and verifies follow relationship still exists via `follows` table query
- Changed follow notification creation in POST /api/users/follow from INSERT to upsert logic: checks for existing notification first, updates it (resetting read=false + timestamp) if found, inserts new if not
- Added notification deletion on unfollow: when a user unfollows, the corresponding follow notification is deleted from the notifications table

Stage Summary:
- Auto-read: Notifications are automatically marked as read 1.5s after the notifications screen opens (Instagram/Facebook-style behavior)
- Badge count auto-updates as notifications are marked read
- Individual click-to-read and "Mark all read" button still functional
- Follow notification dedup: Only the latest follow notification per actor is shown; stale ones from previous follow/unfollow cycles are filtered out
- Active follow check: Follow notifications for users who no longer follow are excluded from results
- Upsert on follow: Re-following updates the existing notification instead of creating duplicates
- Delete on unfollow: Unfollowing removes the follow notification entirely

---
Task ID: 5
Agent: main
Task: Fix Music Title Overflow + Auto-Trim + Improve YouTube API + Story Dark Mode + Story Reply

Work Log:
- Added `truncateTitle()` utility function to both `home-feed.tsx` and `story-viewer.tsx` that strips YouTube suffixes (Official, Music Video, Lyric, etc.) and truncates to 25 chars
- Applied `truncateTitle()` to MusicBar marquee text in `home-feed.tsx` (replaces raw `displayTitle`)
- Applied `truncateTitle()` to story viewer music scrolling text in `story-viewer.tsx`
- Added `&start=0&end=30` to YouTube iframe URLs in both `home-feed.tsx` MusicBar and `story-viewer.tsx` to auto-trim music to 30 seconds for stories/posts
- Rewrote `/api/music/route.ts` with in-memory cache (5-min TTL), cache size limit (100 entries), fallback search queries, `videoEmbeddable=true` filter, and structured error handling
- Fixed story dark mode: changed `bg-black` to `bg-neutral-950` on image elements in `story-viewer.tsx` and `story-create-screen.tsx` preview areas
- Added story reply integration in `story-viewer.tsx`: reply input now sends messages with `message_type: 'story_reply'` and `reference_id` linking to the story, with "Sent" confirmation feedback
- Updated `/api/messages/route.ts` to accept and store `reference_id` field for story reply messages, and include it in both GET and POST response payloads

Stage Summary:
- Music titles no longer overflow — cleaned and truncated to 25 chars with YouTube suffix removal
- YouTube iframes auto-trim to 30 seconds for stories and posts
- Music API improved with caching, fallbacks, and better error handling
- Story backgrounds properly dark (bg-neutral-950) for image stories and create preview
- Story replies now sent as `story_reply` message type with story reference ID

---
Task ID: 2
Agent: messages-screen-improvements
Task: Fix the Messages Screen with Multiple Improvements

Work Log:
- Fixed chat view layout: changed `min-h-[calc(100vh-8rem)]` to `h-[calc(100vh-8rem)]` with header/input as flex-shrink-0 and messages area as flex-1 overflow-y-auto
- Added read receipts: ✓ for delivered, ✓✓ (blue) for seen, using `last_read_at` comparison from conversation_participants
- Added `markMessagesAsRead()` function calling PUT /api/messages with {userId, otherUserId} to update last_read_at
- Fixed voice message rendering: unique temp IDs with random suffix, preserved duration/media_url in optimistic updates, null-safe API response mapping
- Added call log bubbles: CallLogBubble component renders call_audio/call_video as centered system messages with duration or "Missed" styling
- Added story reply integration: StoryReplyBubble with gradient thumbnail header and "Replied to your story" label
- Added PUT handler in /api/messages route.ts to mark messages as read
- Updated GET handler to compute real seen status from last_read_at comparison
- Added migration helper for new message_type values (call_audio, call_video, story_reply)

Stage Summary:
- Chat layout properly fixed: only messages scroll, header/input stay fixed
- Read receipts work with checkmarks based on actual last_read_at timestamps
- Voice messages properly preserve duration through optimistic update cycle
- Call logs display as centered pill-shaped system messages
- Story replies show with Instagram-style gradient accent
- PUT /api/messages marks conversations as read and clears unread counts

---
Task ID: 2
Agent: Main Agent
Task: Fix Message screen layout + read receipts + voice messages + call logs + story replies

Work Log:
- Changed chat view from min-h to h-[calc(100vh-8rem)] with flex-col layout
- Chat header: flex-shrink-0 (fixed), Messages area: flex-1 overflow-y-auto (scrollable), Input: flex-shrink-0 (fixed)
- Added ReadReceipt component showing ✓ (delivered) and ✓✓ blue (seen) checkmarks
- Added markMessagesAsRead() that calls PUT /api/messages with {userId, otherUserId}
- Uses markedReadRef Set to avoid redundant API calls
- Auto-marks messages as read when opening a chat
- Fixed voice message temp IDs with unique format: temp-voice-{userId}-{timestamp}-{random}
- Added CallLogBubble component for call_audio/call_video message types
- Added StoryReplyBubble component with Instagram-style gradient header
- Added PUT handler to /api/messages route for marking messages as read (updates last_read_at)
- GET handler now computes real seen status from last_read_at comparison
- Updated messages-screen.tsx to use useCall() context instead of useWebRTC

Stage Summary:
- Message screen layout properly fixed with only messages scrolling
- Read receipts working with ✓/✓✓ indicators
- Voice messages properly preserved after sending
- Call logs and story replies supported in message types
- Messages API has PUT handler for read receipts

---
Task ID: 3
Agent: Main Agent
Task: Global incoming call banner + WebRTC SDP fix

Work Log:
- Fixed WebRTC SDP m-line mismatch by using transceiver.sender.replaceTrack() instead of addTrack() in answerCall()
- Added offerToReceiveAudio/offerToReceiveVideo to offer options in startCall()
- Created /src/context/call-context.tsx with CallProvider and useCall() hook
- Updated app-shell.tsx with global incoming call banner (slides from top)
- Banner shows on ALL screens with caller name, call type, Accept/Decline buttons
- CallOverlay renders in app-shell for outgoing/connected states only
- Updated page.tsx to wrap AppShell with CallProvider
- Updated messages-screen.tsx to use useCall() instead of useWebRTC

Stage Summary:
- WebRTC SDP m-line mismatch error fixed
- Global incoming call banner appears on all screens
- Call context shared across app via CallProvider

---
Task ID: 4
Agent: Main Agent
Task: Notifications auto-read + dedupe follow/unfollow spam

Work Log:
- Added auto-mark-read after 1.5s delay when NotificationsScreen mounts with unread notifications
- Updated notifications GET handler to dedupe follow notifications per actor
- Groups follow notifications by actor_id, keeps only latest per actor
- Checks follows table to verify active relationships, excludes stale follows
- Updated follow API to upsert notifications (update existing instead of creating duplicates)
- On unfollow: deletes the follow notification entirely
- On follow: updates existing notification (reset read: false) or creates new one

Stage Summary:
- Notifications auto-mark as read when screen opens
- Follow/unfollow spam no longer creates duplicate notifications
- Only latest follow notification per actor shown, and only if still following

---
Task ID: 5
Agent: Main Agent
Task: Music title overflow + auto-trim + YouTube API + story dark mode + story reply

Work Log:
- Added truncateTitle() utility to home-feed.tsx and story-viewer.tsx (strips YouTube suffixes, limits to 25 chars)
- Added &start=0&end=30 to YouTube iframe URLs for 30-second auto-trim
- Rewrote /api/music/route.ts with in-memory cache (5-min TTL), fallback queries, videoEmbeddable filter
- Changed story image background from bg-black to bg-neutral-950 for dark mode
- Added story reply functionality in story-viewer.tsx with message_type: 'story_reply'
- Reply input sends to /api/messages with reference_id linking to the story

Stage Summary:
- Music titles no longer overflow (truncated to 25 chars, YouTube suffixes removed)
- Music auto-trims to 30 seconds in stories and posts
- YouTube API has caching and fallback queries for reliability
- Story background is dark mode (bg-neutral-950)
- Story replies sent as special message type in chat
