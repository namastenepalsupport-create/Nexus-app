# Task 4-5-6-calls: Fix call disconnect sync, self-preview, and add call controls

## Summary
Fixed three key issues with the WebRTC calling system:

1. **Call disconnect sync**: The caller couldn't end calls properly because `endCall()` only looked at `incomingCall?.callerId` which is null for the caller. Added `targetUserIdRef` to persistently track the target user ID.

2. **Self-preview and camera flip**: Camera flip now properly updates the peer connection sender via `onSwitchCameraTrack` → `replaceVideoTrack`. Local video preview forces re-render with `key` prop.

3. **Call controls**: Added speaker toggle with HTML5 `setSinkId` API, earpiece mode button for audio calls, and improved control layout.

## Files Modified
- `/home/z/my-project/src/hooks/use-webrtc.ts` — Added targetUserIdRef, replaceVideoTrack, fixed endCall/rejectCall
- `/home/z/my-project/src/components/nexus/call-overlay.tsx` — Added onSwitchCameraTrack prop, isEarpieceMode, setSinkId speaker toggle, improved controls
- `/home/z/my-project/src/context/call-context.tsx` — Added replaceVideoTrack to interface and provider
- `/home/z/my-project/src/components/nexus/app-shell.tsx` — Passed replaceVideoTrack as onSwitchCameraTrack to CallOverlay

## Lint Status
Clean — no errors
