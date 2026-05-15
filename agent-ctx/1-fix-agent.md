# Task 1: Fix Messages Not Saving / Conversations Disappearing

## Problem
Messages were not sending/showing properly. After sending a message, the conversation was not being saved/updated — it would disappear from the conversations list.

## Root Causes Identified

### 1. API Schema Detection Was Fragile
The `getMessagesSchema()` function only checked `select('receiver_id')` — if this failed for any reason (not just missing column), it defaulted to 'conversation' mode which returned empty results. This meant the API would return empty conversations/messages when schema detection failed.

### 2. POST Handler Schema Detection Race Condition  
The POST handler relied on `getMessagesSchema()` to decide how to insert messages. If schema detection was wrong (e.g., cached 'direct' but table was actually conversation-based), the insert would fail with a column error and the message would be lost.

### 3. Conversation List Not Updating After Send
`fetchConversations()` was called but not awaited, and there was no optimistic update of the conversations state. This meant the user could navigate back before the conversation list refreshed, seeing an empty/stale list.

### 4. Realtime Filter Was Schema-Specific
The realtime subscription used a filter based on `receiver_id`, which wouldn't work if the table used the conversation schema.

## Fixes Applied

### API Route (`/src/app/api/messages/route.ts`)
1. **Improved `getMessagesSchema()`**: Now checks both `receiver_id` AND `conversation_id` columns to determine schema. Caches result but resets cache on errors.
2. **New `insertMessage()` helper**: Tries direct schema first (sender_id, receiver_id, message, seen: false). On column-related errors, automatically falls back to conversation schema (finds/creates conversation, inserts with conversation_id + content).
3. **Simplified POST handler**: Uses `insertMessage()` instead of separate schema detection + insert, eliminating the race condition.
4. **Post-insert normalization**: Ensures `receiver_id` and `message` fields exist on returned message even when conversation schema was used.
5. **Null-safety**: Filter out undefined `receiver_id`s in GET conversation list, skip messages without valid `otherId`.
6. **Schema cache reset**: On GET errors that suggest schema mismatch, resets the cached schema so next request re-detects.

### Frontend (`/src/components/nexus/messages-screen.tsx`)
1. **Optimistic conversation update**: On successful message send, immediately updates the conversation's `lastMessage` in state before the server refresh.
2. **Search-to-conversation bridge**: When selecting a chat from search results, the user is added to the conversations list so they appear when navigating back.
3. **Realtime subscription fix**: Changed from filtered (receiver_id-based) to unfiltered with client-side filtering, making it work with both schemas.
4. **Voice message fix**: Voice message send also does optimistic conversation update now.

## Files Modified
- `/home/z/my-project/src/app/api/messages/route.ts`
- `/home/z/my-project/src/components/nexus/messages-screen.tsx`
- `/home/z/my-project/worklog.md`
