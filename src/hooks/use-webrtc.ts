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
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
  ]
}

export type { CallType, CallState, IncomingCallData }

/**
 * Parse the m-line types and their order from an SDP string.
 * Returns an array like ['audio', 'video'] preserving the order.
 */
function parseMLinesFromSdp(sdp: string): string[] {
  const mLines: string[] = []
  for (const line of sdp.split('\n')) {
    const trimmed = line.trim()
    if (trimmed.startsWith('m=')) {
      // m=audio 9 UDP/TLS/RTP/SAVPF ... or m=video 9 UDP/TLS/RTP/SAVPF ...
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
 * This is a safety net — if the answer's m-lines are out of order relative
 * to the offer, we swap the sections so they align.
 */
function reorderAnswerMlinesToMatchOffer(
  offerSdp: string,
  answerSdp: string,
): string {
  const offerOrder = parseMLinesFromSdp(offerSdp)
  const answerOrder = parseMLinesFromSdp(answerSdp)

  // If counts differ or orders already match, nothing to do
  if (
    offerOrder.length !== answerOrder.length ||
    offerOrder.every((kind, i) => kind === answerOrder[i])
  ) {
    return answerSdp
  }

  // Split answer SDP into sections (header + m-line sections)
  const lines = answerSdp.split('\n')

  // Extract the session-level header (everything before the first m= line)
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

  // Reorder m-sections to match offer order
  const reordered = [...mSections]
  // Build a map from kind to indices in the answer
  const kindIndices = new Map<string, number[]>()
  mSections.forEach((sec, i) => {
    const arr = kindIndices.get(sec.kind) || []
    arr.push(i)
    kindIndices.set(sec.kind, arr)
  })

  // Assign each offer m-line to the corresponding answer m-section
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

  // Reconstruct SDP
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
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)

  const socketRef = useRef<Socket | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const targetUserIdRef = useRef<string | null>(null)

  const cleanup = useCallback(() => {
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
      if (pcRef.current && pcRef.current.signalingState === 'have-local-offer') {
        try {
          // Safety net: reorder answer m-lines to match our offer if needed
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
        type === 'video' ? { audio: true, video: true } : { audio: true }
      )
      localStreamRef.current = stream
      setLocalStream(stream)
      setCallType(type)

      const pc = new RTCPeerConnection(ICE_SERVERS)
      pcRef.current = pc

      // Use addTransceiver instead of addTrack to explicitly control
      // transceiver creation and m-line order. This guarantees that:
      //   - Audio m-line always comes first
      //   - Video m-line (if present) always comes second
      //   - No extra recvonly m-lines are created
      // The deprecated offerToReceiveAudio/Video options are removed because
      // addTransceiver already determines which m-lines appear in the offer.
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
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
          if (pc.iceConnectionState === 'failed') {
            pc.restartIce()
          }
        }
      }

      // Create offer — no offerToReceiveAudio/Video needed.
      // addTransceiver already controls which m-lines appear in the SDP.
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)

      socketRef.current?.emit('call-offer', {
        targetUserId,
        offer,
        callType: type,
        callerName: displayName,
      })

      setCallState('outgoing')
      targetUserIdRef.current = targetUserId
    } catch (err) {
      console.error('Failed to start call:', err)
      cleanup()
    }
  }, [cleanup])

  const answerCall = useCallback(async () => {
    if (!incomingCall) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        incomingCall.callType === 'video' ? { audio: true, video: true } : { audio: true }
      )
      localStreamRef.current = stream
      setLocalStream(stream)

      const pc = new RTCPeerConnection(ICE_SERVERS)
      pcRef.current = pc

      // Set up event handlers BEFORE setting remote description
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
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
          if (pc.iceConnectionState === 'failed') {
            pc.restartIce()
          }
        }
      }

      // CRITICAL: Set remote description (the offer) FIRST.
      // This creates transceivers matching the offer's m-line order.
      // We must NOT call addTrack/addTransceiver before this, because
      // that would create additional transceivers and break m-line ordering.
      await pc.setRemoteDescription(new RTCSessionDescription(incomingCall.offer))

      // Use the EXISTING transceivers created by setRemoteDescription.
      // Replace their sender tracks with our local tracks.
      // Do NOT use addTrack — that would create NEW transceivers and
      // cause the "m-lines in answer doesn't match order in offer" error.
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
            // No local video track available (camera denied or audio-only
            // answer to a video call). Set to recvonly so we still receive
            // the remote video without sending our own, keeping the m-line
            // count and order consistent with the offer.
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
      socketRef.current.emit('call-end', { targetUserId: targetId })
    }
    targetUserIdRef.current = null
    cleanup()
  }, [incomingCall, cleanup])

  const rejectCall = useCallback(() => {
    const targetId = targetUserIdRef.current || incomingCall?.callerId
    if (targetId && socketRef.current) {
      socketRef.current.emit('call-end', { targetUserId: targetId })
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
