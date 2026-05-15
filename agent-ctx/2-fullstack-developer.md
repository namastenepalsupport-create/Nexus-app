# Task 2 - Fullstack Developer Work Record

## Task
Add Facebook-style mute/unmute button on video posts and 3-dot dropdown menu to the home feed PostCard component.

## Changes Made
**File**: `/home/z/my-project/src/components/nexus/home-feed.tsx`

### Task 1: Video Mute/Unmute Overlay
- Added `videoRef` (useRef<HTMLVideoElement>) for direct video element access
- Added `globalAudioMuted, toggleGlobalMute` from `useAppStore` in PostCard
- Added IntersectionObserver to auto-play video when visible, pause when not
- Removed `controls` attribute from `<video>` tag
- Added `muted={globalAudioMuted}`, `autoPlay`, `loop` to video element
- Added circular mute/unmute overlay button:
  - Positioned absolute bottom-2 right-2 (8px margin)
  - Style: `w-10 h-10 bg-black/50 backdrop-blur-sm rounded-full`
  - Shows speaker-with-X when muted, speaker-with-waves when unmuted
  - Scale bounce animation on toggle via framer-motion `key` prop
  - `e.stopPropagation()` to prevent double-tap like interference

### Task 2: 3-Dot Dropdown Menu
- Added `showMenu` state and `menuRef` for click-outside detection
- Replaced simple MoreIcon button with dropdown trigger
- Created animated dropdown with framer-motion (scale + opacity spring animation)
- Menu items: Save post, Share, Copy link, Turn on notifications, Mute/Unmute audio, Report post
- Click-outside handler closes menu
- All items close menu on selection
- Toast feedback via dynamically created DOM elements
- Report post styled in red with divider separator

## Lint
- `bun run lint` passes cleanly with no errors
