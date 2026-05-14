# Task 9: Add Audio & Video Calls with WebRTC

## Work Summary

Implemented audio and video calling functionality using WebRTC with a Socket.IO signaling server.

### Files Created:
1. **`/home/z/my-project/mini-services/call-service/package.json`** - Mini-service package config with socket.io dependency
2. **`/home/z/my-project/mini-services/call-service/index.ts`** - Socket.IO signaling server on port 3003 with:
   - User registration (socketId -> userId mapping)
   - Call offer forwarding
   - Call answer forwarding
   - ICE candidate relay
   - Call end notifications
3. **`/home/z/my-project/src/hooks/use-webrtc.ts`** - Custom React hook for WebRTC:
   - Connects to signaling server via `io('/?XTransformPort=3003')`
   - Manages peer connection lifecycle (RTCPeerConnection with STUN server)
   - Exposes: `startCall`, `answerCall`, `endCall`, `rejectCall`
   - State: `callState` (idle/incoming/outgoing/connected), `callType`, `callerName`, `localStream`, `remoteStream`
4. **`/home/z/my-project/src/components/nexus/call-overlay.tsx`** - Full-screen call overlay with:
   - Incoming call screen: caller avatar, name, pulse animation, answer (green) / reject (red) buttons
   - Outgoing call screen: caller avatar, animated dots, "Calling..." text, cancel button
   - Connected call screen:
     - Video: remote video full-screen, local PiP in top-right corner
     - Audio: avatar, animated audio wave bars, call duration timer
     - Bottom controls: Mute, Speaker, End Call, Switch Camera (video only)
   - Call duration timer (MM:SS format)

### Files Modified:
1. **`/home/z/my-project/src/components/nexus/messages-screen.tsx`**:
   - Added imports for `useWebRTC` hook and `CallOverlay` component
   - Initialized `useWebRTC` hook with `user?.id`
   - Added audio call (phone icon) and video call (camera icon) buttons in chat header
   - Rendered `CallOverlay` component at bottom of chat view

### Dependencies Installed:
- `socket.io-client@4.8.3` in main project (for frontend WebSocket connection)
- `socket.io@4.8.3` in call-service mini-service

### Signaling Server:
- Running on port 3003 via `bun index.ts`
- Accessible through Caddy gateway at `/?XTransformPort=3003`
- Verified working with `curl` polling test

### Lint: Passed with no errors
