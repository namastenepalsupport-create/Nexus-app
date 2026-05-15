# Task 5: Fix Follow/Unfollow in 3-dot menu based on actual follow status

## Summary
Fixed the 3-dot menu (PostMenu) in `src/components/nexus/home-feed.tsx` to show "Follow" or "Unfollow" based on whether the current user is actually following the post's author.

## Changes Made

### PostMenu component (lines ~222-440)
1. **Added props**: `isFollowing: boolean` and `onFollowToggle: (following: boolean) => void`
2. **Renamed state**: `unfollowing` → `followLoading` for clarity
3. **Replaced `handleUnfollow`** with `handleFollowToggle`:
   - Optimistic update: calls `onFollowToggle(!isFollowing)` immediately
   - Calls `/api/users/follow` toggle endpoint
   - Uses server response `data.following` to correct state if needed
   - Reverts to original `isFollowing` on error
4. **Updated button text/icon**:
   - `isFollowing=true` → "Unfollow user" with people-group icon, loading: "Unfollowing..."
   - `isFollowing=false` → "Follow user" with user-plus icon, loading: "Following..."

### HomeFeed component (lines ~1067-1400)
1. **Added state**: `menuIsFollowing` (boolean, defaults to false)
2. **Created `handleMenuOpen`** async function:
   - Sets `menuPost` state
   - Fetches follow status from `/api/users?userId=...&currentUserId=...`
   - Sets `menuIsFollowing` from `profile.is_following` in response
   - Defaults to `false` for own posts or on error
3. **Updated PostMenu rendering**: passes `isFollowing={menuIsFollowing}` and `onFollowToggle={setMenuIsFollowing}`
4. **Changed `onMenuOpen` prop**: from `setMenuPost` to `handleMenuOpen`

### Bug fix
- Fixed missing `</svg>` closing tag on the unfollow icon SVG that was causing a lint parsing error
