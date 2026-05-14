import { createServer } from 'http'
import { Server } from 'socket.io'

const httpServer = createServer()
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
})

// Store online users: socketId -> userId
const onlineUsers = new Map<string, string>()

io.on('connection', (socket) => {
  console.log('Connected:', socket.id)

  // Register user
  socket.on('register', (userId: string) => {
    onlineUsers.set(socket.id, userId)
    console.log(`User ${userId} registered with socket ${socket.id}`)
  })

  // Call offer
  socket.on('call-offer', ({ targetUserId, offer, callType, callerName }) => {
    // Find target user's socket
    for (const [socketId, userId] of onlineUsers) {
      if (userId === targetUserId) {
        io.to(socketId).emit('incoming-call', {
          callerId: onlineUsers.get(socket.id),
          callerName,
          offer,
          callType,
        })
        break
      }
    }
  })

  // Call answer
  socket.on('call-answer', ({ targetUserId, answer }) => {
    for (const [socketId, userId] of onlineUsers) {
      if (userId === targetUserId) {
        io.to(socketId).emit('call-answered', { answer })
        break
      }
    }
  })

  // ICE candidate
  socket.on('ice-candidate', ({ targetUserId, candidate }) => {
    for (const [socketId, userId] of onlineUsers) {
      if (userId === targetUserId) {
        io.to(socketId).emit('ice-candidate', { candidate })
        break
      }
    }
  })

  // Call ended
  socket.on('call-end', ({ targetUserId }) => {
    for (const [socketId, userId] of onlineUsers) {
      if (userId === targetUserId) {
        io.to(socketId).emit('call-ended')
        break
      }
    }
  })

  socket.on('disconnect', () => {
    onlineUsers.delete(socket.id)
    console.log('Disconnected:', socket.id)
  })
})

httpServer.listen(3003, () => {
  console.log('Call signaling server running on port 3003')
})

// Keep process alive
setInterval(() => {}, 60000)
