# Task 3-6: Upgrade Story Viewer

## Summary
Upgraded story-viewer.tsx with 5 major changes: 3-dot menu, auto-play (remove pause), mobile fix, close-only navigation, and delete handler.

## Changes Made

### 1. 3-dot Menu
- Added `showMenu`, `showPrivacySub`, `storyPrivacy` states
- Menu button (vertical dots ⋮) placed between audio toggle and close button
- Own stories: Delete Story + Privacy sub-menu (Everyone/Friends/Only Me)
- Other users' stories: Report option
- Closes on click-outside via mousedown listener
- Uses framer-motion for open/close animation

### 2. Removed Play/Pause System
- Removed `isPaused` state
- Removed `handlePointerDown`/`handlePointerUp`
- Removed pause indicator overlay
- Timer always runs (no `isPaused` check)
- Removed `touchStartTime` ref

### 3. Mobile Fix
- Bottom padding: `max(env(safe-area-inset-bottom, 16px), 16px)`
- Touch targets: `w-11 h-11` (44px) for all buttons
- Reaction picker positioned above safe area dynamically

### 4. Close-Only Navigation
- Removed swipe-down-to-close (deltaY > 80 check)
- Removed tap-to-navigate (handleClick with 30%/70% zones)
- Only X button or end-of-stories triggers onClose
- Left/right swipe + double-tap preserved

### 5. Delete Handler
- AlertDialog confirmation before delete
- DELETE /api/stories with { story_id, user_id }
- "Story deleted" toast on success
- Auto-navigate to next story or close viewer

## Lint Status
✅ Clean - no errors
