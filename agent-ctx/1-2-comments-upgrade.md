# Task 1-2: Upgrade Comments System

## Summary
Upgraded the comments system with long-press menu, edit/delete, and threaded replies.

## Changes Made

### API Route (`/src/app/api/comments/route.ts`)
- **GET**: Added `parent_id` query param — fetches replies for a specific comment when provided; fetches only top-level comments (parent_id IS NULL) otherwise; includes reply counts for top-level comments
- **POST**: Added `parent_id` field support for threaded replies; creates notification for parent comment owner on reply
- **PUT**: New endpoint for editing comments — validates ownership before updating
- **DELETE**: New endpoint for deleting comments — validates ownership before deleting

### UI Component (`/src/components/nexus/home-feed.tsx`)
- **Long-press menu**: 500ms touch timer + right-click context menu for own comments
- **Edit mode**: Inline input with Save/Cancel buttons, calls PUT /api/comments
- **Delete**: Calls DELETE /api/comments with loading state
- **Threaded replies**: Reply button, "Replying to @username" indicator, lazy-loaded replies, indented display (border-l-2, pl-4, ml-4), smaller avatars (w-6 h-6) and text (text-[11px]), 2 replies default with "View more" button
- All existing functionality preserved (loading, empty state, input bar)

## Lint Status
Clean — no errors
