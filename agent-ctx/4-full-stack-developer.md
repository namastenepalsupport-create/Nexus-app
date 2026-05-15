# Task 4 - Fix Story Sharing "Network Error"

## Agent: full-stack-developer

## Task Description
Fix the story sharing feature that shows "Network Error" when users try to share stories. Investigate and fix the schema mismatch, add a share action endpoint, and add a share button to the story viewer.

## Work Summary

### Root Cause
- Stories API route's reply action used `receiver_id`, `message`, `seen` columns that may not exist in the current database schema
- The `supabase-helpers.ts` defines `messages` table with `conversation_id` + `content` (NOT `receiver_id` + `message`)
- `conversation_id` is NOT NULL, so inserting without it fails
- The `.select('seen')` fails if `seen` column doesn't exist
- Notification inserts were unprotected — failures cascaded
- Story viewer's `handleSendReply` didn't check HTTP response status
- No share button existed in the story viewer

### Changes Made

**1. `/src/app/api/stories/route.ts`** — Complete rewrite of message insertion logic
- Added `insertMessage()` helper: tries old schema first, falls back to new schema with conversation creation
- Added `safeInsertNotification()` helper: wraps notification inserts, won't fail parent operation
- Fixed reply action: uses `insertMessage()` instead of direct Supabase insert, returns actual error messages
- Added `action: 'share'` endpoint: takes `story_id`, `user_id`, `target_user_id`, fetches story, creates message with `message_type: 'story_share'`
- View action: non-critical errors return warning instead of blocking
- Better error messages throughout

**2. `/src/components/nexus/story-viewer.tsx`** — Share button and error handling
- Added share button (paper airplane icon) in reply bar and own-story bar
- Added share bottom sheet with conversation list, user avatars, send buttons
- Share sheet pauses story playback while open
- Shows story preview card at top
- Loading spinner per-user while sharing
- Success/error feedback with animations
- Fixed reply handling: checks HTTP response status, shows spinner, proper error toasts
- Replaced `replySent: boolean` with `replyStatus: 'idle' | 'sending' | 'sent' | 'error'`

### Lint Status
All lint checks pass cleanly.

### Known Remaining Issues
- Messages API route (`/api/messages`) also has the same schema mismatch (returning 400s in dev logs) but was not in scope for this task
