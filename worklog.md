---
Task ID: 1
Agent: Main Agent
Task: Fix incoming call UI, video call streaming, and calling/ringing experience

Work Log:
- Read and analyzed all call-related components: call-overlay.tsx, use-webrtc.ts, call-service/index.ts, call-context.tsx, app-shell.tsx, messages-screen.tsx
- Updated signaling server (call-service) to support profile images, full names, call rejection, and reason-based call ending
- Updated use-webrtc hook with: callerProfileImage state, targetProfileImage param for startCall, call timeout (45s no-answer), rejected state, better video constraints (1280x720@30fps), disconnected state recovery with 5s timeout
- Updated call-context.tsx to expose callerProfileImage and updated startCall signature
- Rewrote call-overlay.tsx with: profile image display on all call states, background blur with caller image, no-answer and rejected states, ringing animation with duration, self-video preview during outgoing video calls, mirror effect for front camera, separate audio ref for audio calls
- Updated app-shell.tsx incoming call banner with: profile image, background blur, video/audio call type icons
- Updated messages-screen.tsx to pass caller and target profile images when starting calls
- Fixed syntax errors in onClick handlers
- All lint passes, compilation successful

Stage Summary:
- Incoming call UI now shows caller's profile picture with blur background
- Video calls use optimized constraints (1280x720@30fps) with proper self-preview and mirror effect
- Calling experience includes: ringing animation with duration, 45s timeout (no-answer state), call declined state, auto-disconnect on rejection
- Signaling server supports profile images, call rejection events, and reason-based call ending
- Both services running (Next.js on :3000, call service on :3003)
