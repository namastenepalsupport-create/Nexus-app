'use client'

import React, { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

type CallType = 'audio' | 'video'
type CallState = 'idle' | 'incoming' | 'outgoing' | 'connected' | 'no-answer' | 'rejected'

interface CallOverlayProps {
  callState: CallState
  callType: CallType
  callerName: string
  callerProfileImage?: string | null
  localStream: MediaStream | null
  remoteStream: MediaStream | null
  onAnswer: () => void
  onReject: () => void
  onEnd: () => void
  onSwitchCameraTrack?: (newStream: MediaStream) => void
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

export function CallOverlay({
  callState,
  callType,
  callerName,
  callerProfileImage,
  localStream,
  remoteStream,
  onAnswer,
  onReject,
  onEnd,
  onSwitchCameraTrack,
}: CallOverlayProps) {
  const remoteVideoRef = useRef<HTMLVideoElement>(null)
  const localVideoRef = useRef<HTMLVideoElement>(null)
  const remoteAudioRef = useRef<HTMLAudioElement>(null)
  const callingSoundRef = useRef<HTMLAudioElement | null>(null)
  const [callDuration, setCallDuration] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const [isSpeakerOn, setIsSpeakerOn] = useState(true)
  const [isEarpieceMode, setIsEarpieceMode] = useState(false)
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user')
  const [outgoingDuration, setOutgoingDuration] = useState(0)

  // Attach remote stream to video/audio element
  useEffect(() => {
    if (callType === 'video' && remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream
      // Ensure video plays
      remoteVideoRef.current.play().catch(() => {})
    }
    if (callType === 'audio' && remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream
      remoteAudioRef.current.play().catch(() => {})
    }
  }, [remoteStream, callType])

  // Attach local stream to video element
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream
      localVideoRef.current.play().catch(() => {})
    }
  }, [localStream])

  // Call duration timer for connected calls
  useEffect(() => {
    if (callState !== 'connected') {
      setCallDuration(0)
      return
    }
    const interval = setInterval(() => {
      setCallDuration(prev => prev + 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [callState])

  // Outgoing call "ringing" timer
  useEffect(() => {
    if (callState !== 'outgoing') {
      setOutgoingDuration(0)
      return
    }
    const interval = setInterval(() => {
      setOutgoingDuration(prev => prev + 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [callState])

  // Play/stop calling sound on outgoing calls
  useEffect(() => {
    if (callState === 'outgoing') {
      if (!callingSoundRef.current) {
        callingSoundRef.current = new Audio('/sounds/calling.wav')
        callingSoundRef.current.loop = true
      }
      callingSoundRef.current.play().catch(() => {})
    } else {
      if (callingSoundRef.current) {
        callingSoundRef.current.pause()
        callingSoundRef.current.currentTime = 0
        callingSoundRef.current = null
      }
    }
    return () => {
      if (callingSoundRef.current) {
        callingSoundRef.current.pause()
        callingSoundRef.current.currentTime = 0
      }
    }
  }, [callState])

  // Reset controls when call state changes
  useEffect(() => {
    if (callState === 'idle') {
      setIsMuted(false)
      setIsSpeakerOn(true)
      setIsEarpieceMode(false)
      setFacingMode('user')
    }
  }, [callState])

  // Toggle mute
  const toggleMute = () => {
    if (localStream) {
      localStream.getAudioTracks().forEach(t => {
        t.enabled = !t.enabled
      })
      setIsMuted(!isMuted)
    }
  }

  // Toggle speaker using HTML5 setSinkId API
  const toggleSpeaker = async () => {
    const mediaEl = callType === 'video' ? remoteVideoRef.current : remoteAudioRef.current
    if (mediaEl && typeof mediaEl.setSinkId === 'function') {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const audioOutputs = devices.filter(d => d.kind === 'audiooutput')

        if (isSpeakerOn && audioOutputs.length > 1) {
          const earpiece = audioOutputs.find(d => d.label.toLowerCase().includes('earpiece') || d.label.toLowerCase().includes('headphone'))
          if (earpiece) {
            await mediaEl.setSinkId(earpiece.deviceId)
          }
        } else {
          await mediaEl.setSinkId('')
        }
      } catch (err) {
        console.error('Failed to switch audio output:', err)
      }
    }
    setIsSpeakerOn(!isSpeakerOn)
  }

  // Switch camera - replaces the video track in the peer connection
  const switchCamera = async () => {
    if (localStream) {
      const newFacing = facingMode === 'user' ? 'environment' : 'user'
      try {
        const newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: newFacing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
          audio: false,
        })
        const newVideoTrack = newStream.getVideoTracks()[0]
        if (!newVideoTrack) return

        const oldVideoTrack = localStream.getVideoTracks()[0]
        if (oldVideoTrack) {
          localStream.removeTrack(oldVideoTrack)
          oldVideoTrack.stop()
        }
        localStream.addTrack(newVideoTrack)

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStream
          localVideoRef.current.play().catch(() => {})
        }

        if (onSwitchCameraTrack) {
          onSwitchCameraTrack(localStream)
        }

        setFacingMode(newFacing)
      } catch (err) {
        console.error('Failed to switch camera:', err)
      }
    }
  }

  if (callState === 'idle') return null

  // Format outgoing ringing duration
  const formatRingingTime = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-neutral-900 flex flex-col"
      >
        {/* Incoming Call Screen */}
        {callState === 'incoming' && (
          <div className="flex-1 flex flex-col items-center justify-center px-6 relative overflow-hidden">
            {/* Background blur with profile image */}
            {callerProfileImage && (
              <div className="absolute inset-0">
                <img src={callerProfileImage} alt="" className="w-full h-full object-cover blur-3xl scale-110 opacity-30" />
                <div className="absolute inset-0 bg-neutral-900/80" />
              </div>
            )}

            <div className="relative z-10 flex flex-col items-center">
              {/* Caller Avatar */}
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 200 }}
                className="relative"
              >
                <div className="w-28 h-28 rounded-full overflow-hidden border-3 border-white/20 shadow-2xl">
                  {callerProfileImage ? (
                    <img src={callerProfileImage} alt={callerName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
                      <span className="text-4xl font-bold text-white">
                        {callerName?.[0]?.toUpperCase() || '?'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Pulse rings */}
                <motion.div
                  animate={{ scale: [1, 1.8], opacity: [0.3, 0] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
                  className="absolute inset-0 w-28 h-28 rounded-full border-2 border-violet-400"
                  style={{ top: 0, left: 0 }}
                />
                <motion.div
                  animate={{ scale: [1, 2.2], opacity: [0.2, 0] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeOut', delay: 0.3 }}
                  className="absolute inset-0 w-28 h-28 rounded-full border-2 border-violet-400"
                  style={{ top: 0, left: 0 }}
                />
                <motion.div
                  animate={{ scale: [1, 2.6], opacity: [0.1, 0] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeOut', delay: 0.6 }}
                  className="absolute inset-0 w-28 h-28 rounded-full border border-violet-400"
                  style={{ top: 0, left: 0 }}
                />
              </motion.div>

              <motion.h2
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="text-2xl font-bold text-white mt-6 mb-2"
              >
                {callerName}
              </motion.h2>

              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="flex items-center gap-2 mb-2"
              >
                {callType === 'video' ? (
                  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 text-neutral-400">
                    <path d="M23 7L16 12L23 17V7Z" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                    <rect x="1" y="5" width="15" height="14" rx="2" stroke="currentColor" strokeWidth={1.5} />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 text-neutral-400">
                    <path d="M22 16.92V19.92C22 20.48 21.56 20.93 21 20.97C20.17 21.03 19.35 20.99 18.55 20.84C16.87 20.51 15.29 19.83 13.9 18.85C12.62 17.96 11.51 16.87 10.62 15.59C9.64 14.2 8.96 12.62 8.63 10.94C8.48 10.14 8.44 9.32 8.5 8.49C8.54 7.93 8.99 7.5 9.55 7.5H12.55C13.02 7.5 13.42 7.84 13.49 8.3C13.55 8.74 13.66 9.17 13.81 9.58C13.93 9.9 13.85 10.26 13.6 10.5L12.31 11.79C13.13 13.3 14.39 14.56 15.9 15.38L17.19 14.09C17.43 13.85 17.79 13.77 18.11 13.89C18.52 14.04 18.95 14.15 19.39 14.21C19.86 14.28 20.2 14.68 20.2 15.15V16.92H22Z" fill="currentColor" />
                  </svg>
                )}
                <p className="text-neutral-400 text-sm">
                  {callType === 'video' ? 'Video Call' : 'Audio Call'}
                </p>
              </motion.div>

              <motion.p
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="text-neutral-500 text-xs animate-pulse"
              >
                Incoming call...
              </motion.p>

              {/* Answer/Reject Buttons */}
              <motion.div
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="flex items-center gap-16 mt-16"
              >
                {/* Reject */}
                <div className="flex flex-col items-center gap-2">
                  <button
                    onClick={onReject}
                    className="w-16 h-16 rounded-full bg-red-500 flex items-center justify-center active:scale-90 transition-transform shadow-lg shadow-red-500/30"
                  >
                    <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-white">
                      <path d="M18.5 5.5L5.5 18.5" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" />
                      <path d="M5.5 5.5L18.5 18.5" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" />
                    </svg>
                  </button>
                  <span className="text-xs text-neutral-400">Decline</span>
                </div>

                {/* Answer */}
                <div className="flex flex-col items-center gap-2">
                  <button
                    onClick={onAnswer}
                    className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center active:scale-90 transition-transform shadow-lg shadow-green-500/30"
                  >
                    <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-white">
                      <path d="M22 16.92V19.92C22 20.48 21.56 20.93 21 20.97C20.17 21.03 19.35 20.99 18.55 20.84C16.87 20.51 15.29 19.83 13.9 18.85C12.62 17.96 11.51 16.87 10.62 15.59C9.64 14.2 8.96 12.62 8.63 10.94C8.48 10.14 8.44 9.32 8.5 8.49C8.54 7.93 8.99 7.5 9.55 7.5H12.55C13.02 7.5 13.42 7.84 13.49 8.3C13.55 8.74 13.66 9.17 13.81 9.58C13.93 9.9 13.85 10.26 13.6 10.5L12.31 11.79C13.13 13.3 14.39 14.56 15.9 15.38L17.19 14.09C17.43 13.85 17.79 13.77 18.11 13.89C18.52 14.04 18.95 14.15 19.39 14.21C19.86 14.28 20.2 14.68 20.2 15.15V16.92H22Z" fill="currentColor" />
                    </svg>
                  </button>
                  <span className="text-xs text-neutral-400">Accept</span>
                </div>
              </motion.div>
            </div>
          </div>
        )}

        {/* Outgoing Call Screen (Ringing) */}
        {callState === 'outgoing' && (
          <div className="flex-1 flex flex-col items-center justify-center px-6 relative overflow-hidden">
            {/* Avatar */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="relative"
            >
              <div className="w-28 h-28 rounded-full overflow-hidden border-3 border-white/20 shadow-2xl">
                {callerProfileImage ? (
                  <img src={callerProfileImage} alt={callerName} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center">
                    <span className="text-4xl font-bold text-white">
                      {callerName?.[0]?.toUpperCase() || '?'}
                    </span>
                  </div>
                )}
              </div>

              {/* Ringing pulse animation */}
              <motion.div
                animate={{ scale: [1, 1.5], opacity: [0.3, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut' }}
                className="absolute inset-0 w-28 h-28 rounded-full border-2 border-emerald-400"
                style={{ top: 0, left: 0 }}
              />
              <motion.div
                animate={{ scale: [1, 2], opacity: [0.2, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeOut', delay: 0.4 }}
                className="absolute inset-0 w-28 h-28 rounded-full border-2 border-emerald-400"
                style={{ top: 0, left: 0 }}
              />
            </motion.div>

            <h2 className="text-2xl font-bold text-white mt-6 mb-2">{callerName}</h2>
            <p className="text-neutral-400 text-sm mb-1">
              {callType === 'video' ? 'Video Call' : 'Audio Call'}
            </p>

            {/* Animated ringing indicator */}
            <div className="flex items-center gap-2 mt-3">
              <motion.div
                animate={{ scale: [1, 1.3, 1], opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 1.2, repeat: Infinity }}
                className="flex gap-1"
              >
                {[0, 1, 2].map(i => (
                  <motion.div
                    key={i}
                    animate={{ height: [4, 16, 4] }}
                    transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
                    className="w-1 bg-emerald-400 rounded-full"
                    style={{ height: 4 }}
                  />
                ))}
              </motion.div>
              <span className="text-emerald-400 text-sm font-medium">Ringing</span>
            </div>

            {/* Ringing duration */}
            <p className="text-neutral-500 text-xs mt-2 tabular-nums">
              {formatRingingTime(outgoingDuration)}
            </p>

            {/* Self video preview during outgoing video call */}
            {callType === 'video' && localStream && (
              <div className="mt-6 w-32 h-44 rounded-2xl overflow-hidden border-2 border-white/10 shadow-lg">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                  style={{ transform: 'scaleX(-1)' }}
                />
              </div>
            )}

            {/* Cancel Button */}
            <button
              onClick={onEnd}
              className="mt-10 w-16 h-16 rounded-full bg-red-500 flex items-center justify-center active:scale-90 transition-transform shadow-lg shadow-red-500/30"
            >
              <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-white">
                <path d="M22 16.92V19.92C22 20.48 21.56 20.93 21 20.97C20.17 21.03 19.35 20.99 18.55 20.84C16.87 20.51 15.29 19.83 13.9 18.85C12.62 17.96 11.51 16.87 10.62 15.59C9.64 14.2 8.96 12.62 8.63 10.94C8.48 10.14 8.44 9.32 8.5 8.49C8.54 7.93 8.99 7.5 9.55 7.5H12.55C13.02 7.5 13.42 7.84 13.49 8.3C13.55 8.74 13.66 9.17 13.81 9.58C13.93 9.9 13.85 10.26 13.6 10.5L12.31 11.79C13.13 13.3 14.39 14.56 15.9 15.38L17.19 14.09C17.43 13.85 17.79 13.77 18.11 13.89C18.52 14.04 18.95 14.15 19.39 14.21C19.86 14.28 20.2 14.68 20.2 15.15V16.92H22Z" fill="currentColor" />
              </svg>
            </button>
          </div>
        )}

        {/* No Answer Screen */}
        {callState === 'no-answer' && (
          <div className="flex-1 flex flex-col items-center justify-center px-6">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-28 h-28 rounded-full overflow-hidden border-3 border-white/10 opacity-60"
            >
              {callerProfileImage ? (
                <img src={callerProfileImage} alt={callerName} className="w-full h-full object-cover grayscale" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-neutral-600 to-neutral-700 flex items-center justify-center">
                  <span className="text-4xl font-bold text-white/60">
                    {callerName?.[0]?.toUpperCase() || '?'}
                  </span>
                </div>
              )}
            </motion.div>

            <motion.h2
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="text-2xl font-bold text-white mt-6 mb-2"
            >
              {callerName}
            </motion.h2>

            <motion.div
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="flex items-center gap-2"
            >
              <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 text-red-400">
                <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" stroke="currentColor" strokeWidth={1.5} />
                <path d="M15 9L9 15" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                <path d="M9 9L15 15" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
              </svg>
              <p className="text-red-400 text-sm font-medium">No Answer</p>
            </motion.div>

            <p className="text-neutral-500 text-xs mt-2">The person didn&apos;t respond</p>
          </div>
        )}

        {/* Rejected Screen */}
        {callState === 'rejected' && (
          <div className="flex-1 flex flex-col items-center justify-center px-6">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-28 h-28 rounded-full overflow-hidden border-3 border-white/10 opacity-60"
            >
              {callerProfileImage ? (
                <img src={callerProfileImage} alt={callerName} className="w-full h-full object-cover grayscale" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-neutral-600 to-neutral-700 flex items-center justify-center">
                  <span className="text-4xl font-bold text-white/60">
                    {callerName?.[0]?.toUpperCase() || '?'}
                  </span>
                </div>
              )}
            </motion.div>

            <motion.h2
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="text-2xl font-bold text-white mt-6 mb-2"
            >
              {callerName}
            </motion.h2>

            <motion.div
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="flex items-center gap-2"
            >
              <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 text-red-400">
                <path d="M18.5 5.5L5.5 18.5" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
                <path d="M5.5 5.5L18.5 18.5" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
              </svg>
              <p className="text-red-400 text-sm font-medium">Call Declined</p>
            </motion.div>
          </div>
        )}

        {/* Connected Call Screen */}
        {callState === 'connected' && (
          <div className="flex-1 flex flex-col relative">
            {/* Remote Video / Audio Visual */}
            {callType === 'video' && remoteStream ? (
              <div className="absolute inset-0 bg-black">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              /* Audio call visual */
              <div className="flex-1 flex flex-col items-center justify-center">
                <motion.div
                  initial={{ scale: 0.8 }}
                  animate={{ scale: 1 }}
                  className="w-28 h-28 rounded-full overflow-hidden border-3 border-white/20 shadow-2xl"
                >
                  {callerProfileImage ? (
                    <img src={callerProfileImage} alt={callerName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
                      <span className="text-4xl font-bold text-white">
                        {callerName?.[0]?.toUpperCase() || '?'}
                      </span>
                    </div>
                  )}
                </motion.div>
                <h2 className="text-2xl font-bold text-white mt-6 mb-2">{callerName}</h2>
                <p className="text-neutral-400 text-sm">{formatDuration(callDuration)}</p>

                {/* Animated audio waves */}
                <div className="flex items-center gap-1 mt-4">
                  {[...Array(7)].map((_, i) => (
                    <motion.div
                      key={i}
                      animate={{
                        height: [8, 24 + Math.random() * 20, 8],
                      }}
                      transition={{
                        duration: 0.5 + Math.random() * 0.5,
                        repeat: Infinity,
                        delay: i * 0.08,
                      }}
                      className="w-1.5 rounded-full bg-green-400"
                      style={{ height: 8 }}
                    />
                  ))}
                </div>

                {/* Hidden audio element for audio calls (for setSinkId) */}
                <audio
                  ref={remoteAudioRef as React.RefObject<HTMLAudioElement>}
                  autoPlay
                  playsInline
                  className="hidden"
                />
              </div>
            )}

            {/* Local Video PiP */}
            {callType === 'video' && localStream && (
              <motion.div
                layout
                className="absolute top-4 right-4 w-28 h-40 rounded-2xl overflow-hidden border-2 border-white/20 shadow-lg z-10 bg-black"
              >
                <video
                  key={`local-${facingMode}`}
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                  style={{ transform: facingMode === 'user' ? 'scaleX(-1)' : 'none' }}
                />
              </motion.div>
            )}

            {/* Top bar overlay for video call */}
            {callType === 'video' && remoteStream && (
              <div className="absolute top-4 left-4 right-36 z-10">
                <div className="bg-black/50 backdrop-blur-md rounded-2xl px-4 py-2.5 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full overflow-hidden border border-white/20">
                    {callerProfileImage ? (
                      <img src={callerProfileImage} alt={callerName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
                        <span className="text-xs font-bold text-white">
                          {callerName?.[0]?.toUpperCase() || '?'}
                        </span>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">{callerName}</p>
                    <p className="text-white/60 text-xs tabular-nums">{formatDuration(callDuration)}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Controls */}
            <div className="absolute bottom-0 left-0 right-0 pb-8 pt-6 px-4">
              <div className="bg-black/50 backdrop-blur-md rounded-3xl px-4 py-5 flex items-center justify-center gap-3">
                {/* Mute */}
                <button onClick={toggleMute} className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${isMuted ? 'bg-white' : 'bg-white/20'}`} title={isMuted ? 'Unmute' : 'Mute'}>
                  {isMuted ? (
                    <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-red-500">
                      <path d="M11 5L6 9H2V15H6L11 19V5Z" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M23 9L17 15" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                      <path d="M17 9L23 15" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white">
                      <path d="M11 5L6 9H2V15H6L11 19V5Z" fill="currentColor" />
                      <path d="M15.54 8.46C16.4774 9.39764 17.004 10.6692 17.004 11.995C17.004 13.3208 16.4774 14.5924 15.54 15.53" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M19.07 4.93C20.9447 6.80528 21.9979 9.34536 21.9979 11.995C21.9979 14.6446 20.9447 17.1847 19.07 19.06" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>

                {/* Speaker / Earpiece toggle */}
                <button onClick={toggleSpeaker} className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${isSpeakerOn ? 'bg-white/20' : 'bg-white'}`} title={isSpeakerOn ? 'Switch to earpiece' : 'Switch to speaker'}>
                  {isSpeakerOn ? (
                    <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white">
                      <path d="M11 5L6 9H2V15H6L11 19V5Z" fill="currentColor" />
                      <path d="M15.54 8.46C16.4774 9.39764 17.004 10.6692 17.004 11.995C17.004 13.3208 16.4774 14.5924 15.54 15.53" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M19.07 4.93C20.9447 6.80528 21.9979 9.34536 21.9979 11.995C21.9979 14.6446 20.9447 17.1847 19.07 19.06" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-neutral-800">
                      <path d="M11 5L6 9H2V15H6L11 19V5Z" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M23 9L17 15" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                      <path d="M17 9L23 15" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                    </svg>
                  )}
                </button>

                {/* End Call */}
                <button onClick={onEnd} className="w-14 h-14 rounded-full bg-red-500 flex items-center justify-center active:scale-90 transition-transform shadow-lg shadow-red-500/30">
                  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6 text-white">
                    <path d="M22 16.92V19.92C22 20.48 21.56 20.93 21 20.97C20.17 21.03 19.35 20.99 18.55 20.84C16.87 20.51 15.29 19.83 13.9 18.85C12.62 17.96 11.51 16.87 10.62 15.59C9.64 14.2 8.96 12.62 8.63 10.94C8.48 10.14 8.44 9.32 8.5 8.49C8.54 7.93 8.99 7.5 9.55 7.5H12.55C13.02 7.5 13.42 7.84 13.49 8.3C13.55 8.74 13.66 9.17 13.81 9.58C13.93 9.9 13.85 10.26 13.6 10.5L12.31 11.79C13.13 13.3 14.39 14.56 15.9 15.38L17.19 14.09C17.43 13.85 17.79 13.77 18.11 13.89C18.52 14.04 18.95 14.15 19.39 14.21C19.86 14.28 20.2 14.68 20.2 15.15V16.92H22Z" fill="currentColor" />
                  </svg>
                </button>

                {/* Switch Camera (video only) */}
                {callType === 'video' && (
                  <button onClick={switchCamera} className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center active:scale-90 transition-transform" title="Flip camera">
                    <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white">
                      <path d="M20 16v4H4v-4M16 4l4 4-4 4M8 4L4 8l4 4M12 4v12" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}

                {/* Earpiece mode (audio only) */}
                {callType === 'audio' && (
                  <button
                    onClick={() => setIsEarpieceMode(!isEarpieceMode)}
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${isEarpieceMode ? 'bg-white' : 'bg-white/20'}`}
                    title={isEarpieceMode ? 'Speaker mode' : 'Earpiece mode'}
                  >
                    <svg viewBox="0 0 24 24" fill="none" className={`w-5 h-5 ${isEarpieceMode ? 'text-neutral-800' : 'text-white'}`}>
                      <rect x="5" y="2" width="14" height="20" rx="3" stroke="currentColor" strokeWidth={1.5} />
                      <circle cx="12" cy="18" r="1" fill="currentColor" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  )
}
