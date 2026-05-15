---
Task ID: 3
Agent: main
Task: Global Incoming Call Banner + WebRTC SDP Fix

Work Log:
- **Part 1: Fixed WebRTC SDP m-line mismatch error**
  - Root cause: In `answerCall()`, using `addTrack()` after `setRemoteDescription()` creates NEW transceivers instead of associating with existing ones from the offer, causing m-line order mismatch
  - Fix: Replaced `addTracksInOrder(pc, stream)` in `answerCall()` with `pc.getTransceivers()` + `transceiver.sender.replaceTrack()` approach
  - After `setRemoteDescription(offer)`, the PC creates transceivers matching the offer's m-line order; we now add local tracks to those EXISTING transceivers
  - Audio transceivers get audio tracks via `replaceTrack()`, video transceivers get video tracks
  - Set `transceiver.direction = 'sendrecv'` to enable bidirectional media
  - Added `offerToReceiveAudio: true` and `offerToReceiveVideo: true` to offer options in `startCall()` for video calls
  - Kept `addTracksInOrder()` only in `startCall()` where it works correctly (we're creating the offer)
  - Exported `CallType`, `CallState`, `IncomingCallData` types from use-webrtc.ts for use by the context

- **Part 2: Global Incoming Call Banner in App Shell**
  - Created `/src/context/call-context.tsx` with `CallProvider` and `useCall` hook
  - `CallProvider` internally uses `useWebRTC` with the current user's ID from `useAuthStore()`
  - `useCall()` returns all WebRTC state and functions: callState, callType, callerName, incomingCall, localStream, remoteStream, startCall, answerCall, endCall, rejectCall
  - Updated `app-shell.tsx` to use `useCall()` context instead of local WebRTC state
  - Added global incoming call banner (AnimatePresence + motion.div) that slides down from top on ANY screen
  - Banner shows caller avatar (animated pulse), caller name, call type, Accept (green) and Decline (red) buttons
  - Full `CallOverlay` renders in app-shell only for outgoing/connected states
  - Removed `CallOverlay` and `useWebRTC` from `messages-screen.tsx`
  - `messages-screen.tsx` now uses `useCall()` context for `startCall` only
  - Updated `page.tsx` to wrap `<AppShell />` with `<CallProvider>`

Stage Summary:
- WebRTC SDP m-line mismatch FIXED - answerCall now uses existing transceivers via replaceTrack instead of addTrack
- Global incoming call banner appears on ALL screens (not just messages)
- Call state centralized via React context (CallProvider + useCall)
- Full CallOverlay still shows for active/connected calls
- All existing functionality preserved
