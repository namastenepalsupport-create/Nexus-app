---
Task ID: 1
Agent: main
Task: Fix WebRTC RTCPeerConnection m-line order error

Work Log:
- Identified root cause: In `answerCall()`, local tracks were added BEFORE `setRemoteDescription(offer)`, causing the answer's m-line order to differ from the offer's
- Rewrote `use-webrtc.ts` with the correct signaling flow: set remote description first, then add tracks
- Added `addTracksInOrder()` helper that sorts tracks (audio before video) for consistent m-line ordering
- Added multiple STUN servers for better ICE connectivity
- Added `oniceconnectionstatechange` handler with `restartIce()` for failed connections
- Added signaling state check before setting remote answer
- Fixed camera switch in `call-overlay.tsx` to properly replace tracks instead of creating new streams
- Updated call signaling server already running on port 3003

Stage Summary:
- WebRTC m-line order error FIXED - the key change is setting remote description before adding tracks in `answerCall()`
- Multiple STUN servers added for better connectivity
- ICE restart on connection failure
- Camera switch now properly replaces video track in existing stream
