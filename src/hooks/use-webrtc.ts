'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { io, Socket } from 'socket.io-client'

type CallType = 'audio' | 'video'
type CallState = 'idle' | 'incoming' | 'outgoing' | 'connected' | 'no-answer' | 'rejected'

interface IncomingCallData {
  callerId: string
  callerName: string
  callerProfileImage: string | null
  callerFullName?: string
  targetProfileImage?: string | null
  offer: RTCSessionDescriptionInit
  callType: CallType
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
  ]
}

// Call timeout duration in ms (45 seconds - like Messenger)
const CALL_TIMEOUT_MS = 45000

export type { CallType, CallState, IncomingCallData }

/**
 * Parse the m-line types and their order from an SDP string.
 */
function parseMLinesFromSdp(sdp: string): string[] {
  const mLines: string[] = []
  for (const line of sdp.split('\n')) {
    const trimmed = line.trim()
    if (trimmed.startsWith('m=')) {
      const kind = trimmed.split(' ')[0].split('=')[1]
      if (kind === 'audio' || kind === 'video') {
        mLines.push(kind)
      }
    }
  }
  return mLines
}

/**
 * Reorder m-lines in the answer SDP to match the offer SDP's m-line order.
 */
function reorderAnswerMlinesToMatchOffer(
  offerSdp: string,
  answerSdp: string,
): string {
  const offerOrder = parseMLinesFromSdp(offerSdp)
  const answerOrder = parseMLinesFromSdp(answerSdp)

  if (
    offerOrder.length !== answerOrder.length ||
    offerOrder.every((kind, i) => kind === answerOrder[i])
  ) {
    return answerSdp
  }

  const lines = answerSdp.split('\n')
  const headerLines: string[] = []
  const mSections: { kind: string; lines: string[] }[] = []
  let currentMSection: { kind: string; lines: string[] } | null = null

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.startsWith('m=')) {
      const kind = trimmed.split(' ')[0].split('=')[1]
      currentMSection = { kind, lines: [line.endsWith('\r') ? line : line] }
      mSections.push(currentMSection)
    } else if (currentMSection) {
      currentMSection.lines.push(line.endsWith('\r') ? line : line)
    } else {
      headerLines.push(line.endsWith('\r') ? line : line)
    }
  }

  const reordered = [...mSections]
  const kindIndices = new Map<string, number[]>()
  mSections.forEach((sec, i) => {
    const arr = kindIndices.get(sec.kind) || []
    arr.push(i)
    kindIndices.set(sec.kind, arr)
  })

  const usedIndices = new Set<number>()
  for (let i = 0; i < offerOrder.length; i++) {
    const targetKind = offerOrder[i]
    const candidates = kindIndices.get(targetKind) || []
    const unusedCandidate = candidates.find(c => !usedIndices.has(c))
    if (unusedCandidate !== undefined) {
      reordered[i] = mSections[unusedCandidate]
      usedIndices.add(unusedCandidate)
    }
  }

  const result = [
    ...headerLines,
    ...reordered.flatMap(sec => sec.lines),
  ].join('\n')

  return result
}

export function useWebRTC(userId: string) {
  const [callState, setCallState] = useState<CallState>('idle')
  const [incomingCall, setIncomingCall] = useState<IncomingCallData | null>(null)
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  const [callType, setCallType] = useState<CallType>('audio')
  const [callerName, setCallerName] = useState('')
  const [callerProfileImage, setCallerProfileImage] = useState<string | null>(null)
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)

  const socketRef = useRef<Socket | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const targetUserIdRef = useRef<string | null>(null)
  const callTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cleanup = useCallback(() => {
    // Clear call timeout
    if (callTimeoutRef.current) {
      clearTimeout(callTimeoutRef.current)
      callTimeoutRef.current = null
    }
    if (pcRef.current) {
      pcRef.current.close()
      pcRef.current = null
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop())
      localStreamRef.current = null
    }
    targetUserIdRef.current = null
    setLocalStream(null)
    setRemoteStream(null)
    setCallState('idle')
    setIncomingCall(null)
    setCallerName('')
    setCallerProfileImage(null)
  }, [])

  // Connect to signaling server
  useEffect(() => {
    if (!userId) return

    const socket = io('/?XTransformPort=3003', { transports: ['websocket'] })
    socketRef.current = socket

    socket.on('connect', () => {
      // Register with userId - profile image will be sent when starting a call
      socket.emit('register', { userId })
    })

    socket.on('incoming-call', (data: IncomingCallData) => {
      setIncomingCall(data)
      setCallState('incoming')
      setCallerName(data.callerName || data.callerFullName || 'Unknown')
      setCallerProfileImage(data.callerProfileImage || null)
      setCallType(data.callType)
    })

    socket.on('call-answered', async ({ answer }: { answer: RTCSessionDescriptionInit }) => {
      if (pcRef.current && pcRef.current.signalingState === 'have-local-offer') {
        try {
          // Clear call timeout since the call was answered
          if (callTimeoutRef.current) {
            clearTimeout(callTimeoutRef.current)
            callTimeoutRef.current = null
          }

          const localOfferSdp = pcRef.current.localDescription?.sdp || ''
          let answerSdp = answer.sdp || ''
          if (localOfferSdp && answerSdp) {
            answerSdp = reorderAnswerMlinesToMatchOffer(localOfferSdp, answerSdp)
          }
          const fixedAnswer = new RTCSessionDescription({
            type: answer.type,
            sdp: answerSdp,
          })
          await pcRef.current.setRemoteDescription(fixedAnswer)
          setCallState('connected')
        } catch (err) {
          console.error('Error setting remote answer:', err)
          cleanup()
        }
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

    socket.on('call-ended', ({ reason }: { reason?: string }) => {
      cleanup()
    })

    socket.on('call-rejected', () => {
      if (callTimeoutRef.current) {
        clearTimeout(callTimeoutRef.current)
        callTimeoutRef.current = null
      }
      setCallState('rejected')
      // Auto-cleanup after showing rejected state briefly
      setTimeout(() => {
        cleanup()
      }, 2000)
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [userId, cleanup])

  const startCall = useCallback(async (
    targetUserId: string,
    type: CallType,
    displayName: string,
    profileImage?: string | null,
    fullName?: string,
    targetProfileImage?: string | null,
  ) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        type === 'video'
          ? { audio: true, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } }
          : { audio: true }
      )
      localStreamRef.current = stream
      setLocalStream(stream)
      setCallType(type)

      const pc = new RTCPeerConnection(ICE_SERVERS)
      pcRef.current = pc

      // Use addTransceiver for explicit m-line control
      const audioTrack = stream.getAudioTracks()[0]
      if (audioTrack) {
        pc.addTransceiver(audioTrack, {
          direction: 'sendrecv',
          streams: [stream],
        })
      }

      if (type === 'video') {
        const videoTrack = stream.getVideoTracks()[0]
        if (videoTrack) {
          pc.addTransceiver(videoTrack, {
            direction: 'sendrecv',
            streams: [stream],
          })
        }
      }

      pc.ontrack = (e) => {
        setRemoteStream(e.streams[0])
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          socketRef.current?.emit('ice-candidate', { targetUserId, candidate: e.candidate })
        }
      }

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed') {
          pc.restartIce()
        } else if (pc.iceConnectionState === 'disconnected') {
          // Give it a moment before cleaning up - might reconnect
          setTimeout(() => {
            if (pcRef.current && pcRef.current.iceConnectionState === 'disconnected') {
              cleanup()
            }
          }, 5000)
        }
      }

      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)

      socketRef.current?.emit('call-offer', {
        targetUserId,
        offer,
        callType: type,
        callerName: displayName,
        callerProfileImage: profileImage || null,
        callerFullName: fullName || displayName,
      })

      setCallState('outgoing')
      setCallerName(displayName)
      setCallerProfileImage(targetProfileImage || null)
      targetUserIdRef.current = targetUserId

      // Set call timeout - if not answered within timeout, auto-end
      callTimeoutRef.current = setTimeout(() => {
        // No answer - notify the other user and show no-answer state
        socketRef.current?.emit('call-end', {
          targetUserId,
          reason: 'no-answer',
        })
        setCallState('no-answer')
        // Auto-cleanup after showing no-answer state
        setTimeout(() => {
          cleanup()
        }, 3000)
      }, CALL_TIMEOUT_MS)
    } catch (err) {
      console.error('Failed to start call:', err)
      cleanup()
    }
  }, [cleanup])

  const answerCall = useCallback(async () => {
    if (!incomingCall) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        incomingCall.callType === 'video'
          ? { audio: true, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } }
          : { audio: true }
      )
      localStreamRef.current = stream
      setLocalStream(stream)

      const pc = new RTCPeerConnection(ICE_SERVERS)
      pcRef.current = pc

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

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed') {
          pc.restartIce()
        } else if (pc.iceConnectionState === 'disconnected') {
          setTimeout(() => {
            if (pcRef.current && pcRef.current.iceConnectionState === 'disconnected') {
              cleanup()
            }
          }, 5000)
        }
      }

      await pc.setRemoteDescription(new RTCSessionDescription(incomingCall.offer))

      const transceivers = pc.getTransceivers()
      for (const transceiver of transceivers) {
        const kind = transceiver.receiver.track.kind
        if (kind === 'audio') {
          const audioTrack = stream.getAudioTracks()[0]
          if (audioTrack) {
            await transceiver.sender.replaceTrack(audioTrack)
            transceiver.direction = 'sendrecv'
          }
        } else if (kind === 'video') {
          const videoTrack = stream.getVideoTracks()[0]
          if (videoTrack && incomingCall.callType === 'video') {
            await transceiver.sender.replaceTrack(videoTrack)
            transceiver.direction = 'sendrecv'
          } else {
            transceiver.direction = 'recvonly'
          }
        }
      }

      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)

      socketRef.current?.emit('call-answer', {
        targetUserId: incomingCall.callerId,
        answer,
      })

      setCallState('connected')
      targetUserIdRef.current = incomingCall.callerId
    } catch (err) {
      console.error('Failed to answer call:', err)
      cleanup()
    }
  }, [incomingCall, cleanup])

  const endCall = useCallback(() => {
    const targetId = targetUserIdRef.current || incomingCall?.callerId
    if (targetId && socketRef.current) {
      socketRef.current.emit('call-end', { targetUserId: targetId, reason: 'ended' })
    }
    targetUserIdRef.current = null
    cleanup()
  }, [incomingCall, cleanup])

  const rejectCall = useCallback(() => {
    const targetId = targetUserIdRef.current || incomingCall?.callerId
    if (targetId && socketRef.current) {
      socketRef.current.emit('call-rejected', { targetUserId: targetId })
    }
    targetUserIdRef.current = null
    cleanup()
  }, [incomingCall, cleanup])

  const replaceVideoTrack = useCallback(async (newStream: MediaStream) => {
    if (!pcRef.current) return
    const senders = pcRef.current.getSenders()
    const videoSender = senders.find(s => s.track?.kind === 'video')
    const newVideoTrack = newStream.getVideoTracks()[0]
    if (videoSender && newVideoTrack) {
      await videoSender.replaceTrack(newVideoTrack)
    }
  }, [])

  return {
    callState,
    callType,
    callerName,
    callerProfileImage,
    incomingCall,
    localStream,
    remoteStream,
    startCall,
    answerCall,
    endCall,
    rejectCall,
    replaceVideoTrack,
  }
}
