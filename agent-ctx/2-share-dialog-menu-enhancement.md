# Task 2: Enhance 3-dot menu and add ShareDialog

## Summary
Enhanced the PostCard component in `/home/z/my-project/src/components/nexus/home-feed.tsx` with:

1. **showToast helper** - Reusable DOM-based toast notification function
2. **ShareDialog component** - Facebook-style bottom-sheet share modal with:
   - Post preview (thumbnail + caption + username)
   - Caption textarea (pre-filled)
   - Audience selector (Public/Friends/Only Me)
   - Share to News Feed, Messenger, Copy Link, Share Externally buttons
3. **Enhanced 3-dot menu** - 11 items (Save, Edit, Share to News Feed, Share to Messenger, Copy Link, Notifications, Mute/Unmute, Who can comment, Hide, Unfollow, Embed) + Report post
4. **Edit Post Dialog** - Inline modal with textarea + Save/Cancel
5. **Updated share button** - Opens ShareDialog instead of navigator.share
6. **Updated handleShare** - Added toast feedback, kept as fallback
7. **New state variables** - showShareDialog, showEditDialog, editCaption, isHidden
8. **isOwnPost check** - Edit post only shown for own posts, Unfollow only for others

## Key Implementation Details
- ShareDialog uses same bottom-sheet pattern as CommentsDialog (spring animation)
- Menu has `max-h-[70vh] overflow-y-auto` for scroll when many items
- Edit dialog calls `PATCH /api/posts/{id}` with updated caption
- Hide post sets `isHidden=true` which makes PostCard return null
- All toast messages use the new `showToast()` helper for consistency

## Lint Status
✅ All lint checks pass cleanly
