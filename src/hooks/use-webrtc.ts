'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { io, Socket } from 'socket.io-client'

type CallType = 'audio' | 'video'
type CallState = 'idle' | 'incoming' | 'outgoing' | 'connected'

interface IncomingCallData {
  callerId: string
  callerName: string
  offer: RTCSessionDescriptionInit
  callType: CallType
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
}

export function useWebRTC(userId: string) {
  const [callState, setCallState] = useState<CallState>('idle')
  const [incomingCall, setIncomingCall] = useState<IncomingCallData | null>(null)
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  const [callType, setCallType] = useState<CallType>('audio')
  const [callerName, setCallerName] = useState('')
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)

  const socketRef = useRef<Socket | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)

  const cleanup = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close()
      pcRef.current = null
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop())
      localStreamRef.current = null
    }
    setLocalStream(null)
    setRemoteStream(null)
    setCallState('idle')
    setIncomingCall(null)
    setCallerName('')
  }, [])

  // Connect to signaling server
  useEffect(() => {
    if (!userId) return

    const socket = io('/?XTransformPort=3003', { transports: ['websocket'] })
    socketRef.current = socket

    socket.on('connect', () => {
      socket.emit('register', userId)
    })

    socket.on('incoming-call', (data: IncomingCallData) => {
      setIncomingCall(data)
      setCallState('incoming')
      setCallerName(data.callerName)
      setCallType(data.callType)
    })

    socket.on('call-answered', async ({ answer }: { answer: RTCSessionDescriptionInit }) => {
      if (pcRef.current) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer))
        setCallState('connected')
      }
    })

    socket.on('ice-candidate', async ({ candidate }: { candidate: RTCIceCandidateInit }) => {
      if (pcRef.current && candidate) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate))
        } catch (err) {
          console.error('Error adding ICE candidate:', err)
        }
      }
    })

    socket.on('call-ended', () => {
      cleanup()
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [userId, cleanup])

  const startCall = useCallback(async (targetUserId: string, type: CallType, displayName: string) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        type === 'video' ? { video: true, audio: true } : { audio: true }
      )
      localStreamRef.current = stream
      setLocalStream(stream)
      setCallType(type)

      const pc = new RTCPeerConnection(ICE_SERVERS)
      pcRef.current = pc

      stream.getTracks().forEach(t => pc.addTrack(t, stream))

      pc.ontrack = (e) => {
        setRemoteStream(e.streams[0])
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          socketRef.current?.emit('ice-candidate', { targetUserId, candidate: e.candidate })
        }
      }

      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)

      socketRef.current?.emit('call-offer', {
        targetUserId,
        offer,
        callType: type,
        callerName: displayName,
      })

      setCallState('outgoing')
    } catch (err) {
      console.error('Failed to start call:', err)
      cleanup()
    }
  }, [cleanup])

  const answerCall = useCallback(async () => {
    if (!incomingCall) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        incomingCall.callType === 'video' ? { video: true, audio: true } : { audio: true }
      )
      localStreamRef.current = stream
      setLocalStream(stream)

      const pc = new RTCPeerConnection(ICE_SERVERS)
      pcRef.current = pc

      stream.getTracks().forEach(t => pc.addTrack(t, stream))

      pc.ontrack = (e) => {
        setRemoteStream(e.streams[0])
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          socketRef.current?.emit('ice-candidate', {
            targetUserId: incomingCall.callerId,
            candidate: e.candidate,
          })
        }
      }

      await pc.setRemoteDescription(new RTCSessionDescription(incomingCall.offer))
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)

      socketRef.current?.emit('call-answer', {
        targetUserId: incomingCall.callerId,
        answer,
      })

      setCallState('connected')
    } catch (err) {
      console.error('Failed to answer call:', err)
      cleanup()
    }
  }, [incomingCall, cleanup])

  const endCall = useCallback(() => {
    const targetId = incomingCall?.callerId
    if (targetId && socketRef.current) {
      socketRef.current.emit('call-end', { targetUserId: targetId })
    }
    cleanup()
  }, [incomingCall, cleanup])

  const rejectCall = useCallback(() => {
    if (incomingCall?.callerId && socketRef.current) {
      socketRef.current.emit('call-end', { targetUserId: incomingCall.callerId })
    }
    cleanup()
  }, [incomingCall, cleanup])

  return {
    callState,
    callType,
    callerName,
    incomingCall,
    localStream,
    remoteStream,
    startCall,
    answerCall,
    endCall,
    rejectCall,
  }
}
