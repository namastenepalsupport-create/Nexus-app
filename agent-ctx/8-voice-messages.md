# Task 8: Add Voice Messages to Chat

## Work Log

- Read worklog.md to understand previous agents' work (Tasks 1-7)
- Read messages-screen.tsx, messages API route, nexus-icons.tsx, upload API, and DB schemas

### Changes Made:

1. **nexus-icons.tsx** - Added 4 new icons:
   - `MicIcon` — Microphone icon for voice recording button
   - `PlayIcon` — Play triangle for voice message playback
   - `PauseIcon` — Pause bars for voice message playback
   - `StopIcon` — Stop square for recording stop button

2. **messages-screen.tsx** - Major update with voice message support:
   - Updated `ChatMessage` interface with `message_type?: 'text' | 'voice' | 'image'`, `media_url?: string | null`, `duration?: number`
   - Added `formatDuration()` helper function for mm:ss display
   - Created `VoiceMessageBubble` component:
     - Play/pause button with triangle/pause icons
     - 32-bar waveform visualization with pseudo-random heights
     - Animated bars when playing (framer-motion with staggered delays)
     - Progress tracking via `requestAnimationFrame` (fixed lint issue with `useRef` pattern)
     - Duration display in mm:ss format
     - Color changes based on playback progress (active vs inactive bars)
     - Proper cleanup of audio element and animation frames
   - Created `RecordingIndicator` component:
     - Red pulsing dot with animation
     - "Recording" text in red
     - Elapsed time counter
     - Cancel (X) button to discard recording
     - Stop button (white square on black circle)
   - Added voice recording state and logic:
     - `isRecording`, `recordingElapsedTime` state
     - `mediaRecorderRef`, `recordingTimerRef`, `recordingStartTimeRef` refs
     - `handleStartRecording()` — Uses `MediaRecorder` API, requests microphone access, collects audio chunks
     - `handleCancelRecording()` — Stops recording without sending (duration < 1 trick)
     - `handleStopRecording()` — Stops recording and triggers send via `onstop` callback
     - `handleSendVoiceMessage()` — Uploads blob to `/api/upload` with bucket 'audio', then sends message with `message_type: 'voice'`
   - Updated chat input area:
     - Mic button replaces send button when no text is typed
     - Send button appears when text is typed
     - Recording mode replaces text input with RecordingIndicator (AnimatePresence transition)
   - Updated message bubbles:
     - Voice messages show `VoiceMessageBubble` instead of text
     - Voice bubbles use `min-w-[200px]` instead of `max-w-[75%]`
     - Text messages render as before
   - Fixed JSX structure for CallOverlay (was missing Fragment wrapper)
   - Updated all hardcoded colors to semantic tokens (bg-background, bg-secondary, text-muted-foreground, etc.)

3. **messages API route.ts** - Updated to handle voice messages:
   - GET: Added `message_type`, `media_url`, `duration` to enriched message response
   - POST: Accepts `message_type`, `media_url`, `duration` from request body
   - POST: Dynamically builds insert data, only includes `media_url` and `duration` if provided
   - POST: Returns `message_type`, `media_url`, `duration` in enriched response

4. **supabase-helpers.ts** - Added `duration INTEGER` column to messages table schema

5. **init-db/route.ts** - Added ALTER TABLE statements with IF NOT EXISTS checks for `message_type`, `media_url`, `duration` columns on messages table

- Lint check passed with no errors
- Dev server running successfully, API returning voice message fields correctly
