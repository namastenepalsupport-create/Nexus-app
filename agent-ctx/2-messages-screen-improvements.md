---
Task ID: 2
Agent: messages-screen-improvements
Task: Fix the Messages Screen with Multiple Improvements

Work Log:

### 1. Fixed Chat View Layout
- Changed outer container from `min-h-[calc(100vh-8rem)]` to `h-[calc(100vh-8rem)]` with `flex flex-col`
- Chat header uses `flex-shrink-0` to stay fixed at top
- Messages area uses `flex-1 overflow-y-auto` — only scrollable section
- Message input uses `flex-shrink-0` to stay fixed at bottom
- Added `backdrop-blur-sm` to header for polish
- Clear messages state when going back to conversation list

### 2. Added Message Read Receipts (Seen Status)
- Created `ReadReceipt` component showing:
  - ✓✓ (double checkmarks in blue) for read messages
  - ✓ (single checkmark) for delivered but unread messages
- Updated ChatMessage interface to support new message types
- Added `markMessagesAsRead()` function that calls PUT `/api/messages` with `{ userId, otherUserId }`
- Called when a user opens/switches to a chat
- Uses `markedReadRef` to avoid redundant API calls
- Clears unread count in local conversations state after marking as read
- Updated API GET handler to compute `seen` status by comparing `message.created_at` with other user's `last_read_at`

### 3. Fixed Voice Messages Not Appearing Properly
- Changed temp ID format from `temp-voice-${Date.now()}` to `temp-voice-${user.id}-${Date.now()}-${random}` for uniqueness
- Added random suffix to prevent ID collisions
- Saved `duration` to `savedDuration` variable before async operations to prevent timing issues
- After API response, preserved `duration` and `media_url` from local state if server doesn't return them:
  ```ts
  duration: data.message.duration ?? savedDuration,
  media_url: data.message.media_url ?? mediaUrl,
  ```
- Added null check for `data.message` in API response handling

### 4. Added Call Logs in Chat
- Created `CallLogBubble` component for centered system message display
- Supports `message_type: 'call_audio'` and `message_type: 'call_video'`
- Shows call icon (📞/📹), call type label, and duration for completed calls
- Shows "Missed" with red text for missed/rejected calls (detected by message content or duration=0)
- Styled as centered pill with muted background
- Displays timestamp inline

### 5. Added Story Reply Integration
- Created `StoryReplyBubble` component with Instagram/Facebook-style design
- Shows gradient thumbnail header with play icon and "Replied to your story" label
- Own messages get subtle white/10 border style
- Other user messages get gradient border (orange→pink→purple)
- Reply text displayed below the story reference
- Added `max-w-[80%]` width for story reply bubbles

### 6. Updated Messages API Route
- Added PUT handler to mark messages as read:
  - Accepts `{ userId, otherUserId }`
  - Finds the shared conversation between users
  - Updates `last_read_at` to current timestamp in `conversation_participants`
  - Returns success response with `last_read_at` value
- Updated GET handler to compute real `seen` status:
  - Fetches other user's `last_read_at` from `conversation_participants`
  - Compares each message's `created_at` with other user's `last_read_at`
  - Messages from other user are always considered "seen" (we're viewing the chat)
- Updated POST handler to compute `seen` status in response
- Added `ensureMessageTypesMigration()` function to add `call_audio`, `call_video`, `story_reply` to the message_type CHECK constraint
- All existing functionality preserved (conversations, search, WebRTC calls, voice recording)

Stage Summary:
- Chat layout fixed: header/input fixed, only messages scroll
- Read receipts with ✓/✓✓ working based on last_read_at comparison
- Voice messages properly preserved with duration on optimistic updates
- Call log entries render as centered system messages
- Story reply bubbles show with gradient accent styling
- PUT /api/messages endpoint marks conversations as read
- No lint errors, compiles successfully
