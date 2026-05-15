import { createServer } from 'http'
import { Server } from 'socket.io'

const httpServer = createServer()
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
})

// Store online users: socketId -> { userId, profileImage }
const onlineUsers = new Map<string, { userId: string; profileImage: string | null }>()

io.on('connection', (socket) => {
  console.log('Connected:', socket.id)

  // Register user with profile image
  socket.on('register', (data: { userId: string; profileImage?: string | null }) => {
    onlineUsers.set(socket.id, {
      userId: data.userId,
      profileImage: data.profileImage || null
    })
    console.log(`User ${data.userId} registered with socket ${socket.id}`)
  })

  // Call offer - includes caller profile image and full name
  socket.on('call-offer', ({ targetUserId, offer, callType, callerName, callerProfileImage, callerFullName }) => {
    const callerInfo = onlineUsers.get(socket.id)
    for (const [socketId, userData] of onlineUsers) {
      if (userData.userId === targetUserId) {
        // Get the target user's profile image too
        io.to(socketId).emit('incoming-call', {
          callerId: callerInfo?.userId,
          callerName,
          callerProfileImage: callerProfileImage || null,
          callerFullName: callerFullName || callerName,
          targetProfileImage: userData.profileImage,
          offer,
          callType,
        })
        break
      }
    }
  })

  // Call answer
  socket.on('call-answer', ({ targetUserId, answer }) => {
    for (const [socketId, userData] of onlineUsers) {
      if (userData.userId === targetUserId) {
        io.to(socketId).emit('call-answered', { answer })
        break
      }
    }
  })

  // ICE candidate
  socket.on('ice-candidate', ({ targetUserId, candidate }) => {
    for (const [socketId, userData] of onlineUsers) {
      if (userData.userId === targetUserId) {
        io.to(socketId).emit('ice-candidate', { candidate })
        break
      }
    }
  })

  // Call ended / rejected / no answer
  socket.on('call-end', ({ targetUserId, reason }) => {
    for (const [socketId, userData] of onlineUsers) {
      if (userData.userId === targetUserId) {
        io.to(socketId).emit('call-ended', { reason: reason || 'ended' })
        break
      }
    }
  })

  // Call rejected by receiver
  socket.on('call-rejected', ({ targetUserId }) => {
    for (const [socketId, userData] of onlineUsers) {
      if (userData.userId === targetUserId) {
        io.to(socketId).emit('call-rejected')
        break
      }
    }
  })

  socket.on('disconnect', () => {
    const userData = onlineUsers.get(socket.id)
    if (userData) {
      console.log(`User ${userData.userId} disconnected (${socket.id})`)
    }
    onlineUsers.delete(socket.id)
  })
})

httpServer.listen(3003, () => {
  console.log('Call signaling server running on port 3003')
})

// Keep process alive
setInterval(() => {}, 60000)
