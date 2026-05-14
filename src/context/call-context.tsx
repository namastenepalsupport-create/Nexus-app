'use client'

import React, { createContext, useContext, useMemo } from 'react'
import { useWebRTC, CallType, CallState, IncomingCallData } from '@/hooks/use-webrtc'
import { useAuthStore } from '@/stores/auth-store'

interface CallContextValue {
  callState: CallState
  callType: CallType
  callerName: string
  incomingCall: IncomingCallData | null
  localStream: MediaStream | null
  remoteStream: MediaStream | null
  startCall: (targetUserId: string, type: CallType, displayName: string) => Promise<void>
  answerCall: () => Promise<void>
  endCall: () => void
  rejectCall: () => void
  replaceVideoTrack: (newStream: MediaStream) => Promise<void>
}

const CallContext = createContext<CallContextValue | null>(null)

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore()
  const webrtc = useWebRTC(user?.id || '')

  const value = useMemo(() => ({
    callState: webrtc.callState,
    callType: webrtc.callType,
    callerName: webrtc.callerName,
    incomingCall: webrtc.incomingCall,
    localStream: webrtc.localStream,
    remoteStream: webrtc.remoteStream,
    startCall: webrtc.startCall,
    answerCall: webrtc.answerCall,
    endCall: webrtc.endCall,
    rejectCall: webrtc.rejectCall,
    replaceVideoTrack: webrtc.replaceVideoTrack,
  }), [
    webrtc.callState,
    webrtc.callType,
    webrtc.callerName,
    webrtc.incomingCall,
    webrtc.localStream,
    webrtc.remoteStream,
    webrtc.startCall,
    webrtc.answerCall,
    webrtc.endCall,
    webrtc.rejectCall,
    webrtc.replaceVideoTrack,
  ])

  return (
    <CallContext.Provider value={value}>
      {children}
    </CallContext.Provider>
  )
}

export function useCall(): CallContextValue {
  const context = useContext(CallContext)
  if (!context) {
    throw new Error('useCall must be used within a CallProvider')
  }
  return context
}
