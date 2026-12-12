require('dotenv').config({ path: '.env.local' });

const { createServer } = require('http');
const { Server } = require('socket.io');
const { MongoClient, ObjectId } = require('mongodb');
const jwt = require('jsonwebtoken');

const PORT = process.env.PORT || process.env.SOCKET_PORT || 3001;
const AUTH_SECRET = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET;

const httpServer = createServer();

// The app is opened from localhost, 127.0.0.1 and from the phone on the LAN,
// so accept any origin. Sockets still need a valid signed token to connect.
const io = new Server(httpServer, {
  cors: {
    origin(origin, callback) {
      callback(null, true);
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// MongoDB connection
let db;
if (process.env.MONGODB_URI) {
  MongoClient.connect(process.env.MONGODB_URI)
    .then((client) => {
      console.log('Connected to MongoDB');
      db = client.db('instagramclone');
    })
    .catch((error) => console.error('MongoDB connection error:', error));
} else {
  console.log('MongoDB URI not found. Socket server will run without database features.');
}

// Store online users: userId -> socket id
const onlineUsers = new Map();

// Only accept sockets that present a valid signed token.
io.use((socket, next) => {
  if (!AUTH_SECRET) {
    return next(new Error('Server is missing NEXTAUTH_SECRET'));
  }

  try {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Missing authentication token'));
    }

    const payload = jwt.verify(token, AUTH_SECRET);
    if (!payload || !payload.sub) {
      return next(new Error('Invalid authentication token'));
    }

    socket.userId = payload.sub;
    next();
  } catch (error) {
    next(new Error('Invalid or expired authentication token'));
  }
});

io.on('connection', (socket) => {
  const userId = socket.userId;
  console.log('User connected:', userId);

  onlineUsers.set(userId, socket.id);
  socket.join(userId);

  if (db) {
    db.collection('users')
      .updateOne({ _id: new ObjectId(userId) }, { $set: { isOnline: true, lastSeen: new Date() } })
      .catch((error) => console.error('Error updating online status:', error));
  }

  socket.broadcast.emit('user_online', userId);

  // Join a conversation room so typing events reach the right people.
  socket.on('join_conversation', (conversationId) => {
    if (conversationId) {
      socket.join(`conversation:${conversationId}`);
    }
  });

  socket.on('leave_conversation', (conversationId) => {
    if (conversationId) {
      socket.leave(`conversation:${conversationId}`);
    }
  });

  // Handle private messages. The sender is taken from the verified socket.
  socket.on('send_message', async (data) => {
    const { conversationId, content, messageType, media } = data || {};

    if (!conversationId || !ObjectId.isValid(conversationId)) {
      socket.emit('message_error', { error: 'Invalid conversation' });
      return;
    }

    try {
      if (!db) {
        socket.emit('message_error', { error: 'Database not connected' });
        return;
      }

      const conversation = await db.collection('conversations').findOne({
        _id: new ObjectId(conversationId),
        participants: new ObjectId(userId),
      });

      if (!conversation) {
        socket.emit('message_error', { error: 'Conversation not found' });
        return;
      }

      const now = new Date();
      const message = {
        conversationId: new ObjectId(conversationId),
        senderId: new ObjectId(userId),
        content,
        messageType: messageType || 'text',
        media,
        reactions: [],
        isEdited: false,
        isDeleted: false,
        readBy: [{ userId: new ObjectId(userId), readAt: now }],
        createdAt: now,
        updatedAt: now,
      };

      const result = await db.collection('messages').insertOne(message);
      message._id = result.insertedId;

      const unreadUpdates = {};
      conversation.participants.forEach((participantId) => {
        if (!participantId.equals(new ObjectId(userId))) {
          unreadUpdates[`unreadCount.${participantId.toString()}`] = 1;
        }
      });

      await db.collection('conversations').updateOne(
        { _id: new ObjectId(conversationId) },
        {
          $set: {
            lastMessage: result.insertedId,
            lastMessageAt: now,
            updatedAt: now,
          },
          ...(Object.keys(unreadUpdates).length > 0 ? { $inc: unreadUpdates } : {}),
        }
      );

      const sender = await db
        .collection('users')
        .findOne({ _id: new ObjectId(userId) }, { projection: { username: 1, profilePicture: 1 } });

      const payload = { ...message, sender };

      conversation.participants.forEach((participantId) => {
        io.to(participantId.toString()).emit('new_message', payload);
      });
    } catch (error) {
      console.error('Error sending message:', error);
      socket.emit('message_error', { error: 'Failed to send message' });
    }
  });

  // Handle message read status
  socket.on('mark_as_read', async (data) => {
    const { messageId } = data || {};
    if (!messageId || !ObjectId.isValid(messageId) || !db) return;

    try {
      await db.collection('messages').updateOne(
        { _id: new ObjectId(messageId) },
        {
          $addToSet: {
            readBy: { userId: new ObjectId(userId), readAt: new Date() },
          },
        }
      );

      const message = await db.collection('messages').findOne({ _id: new ObjectId(messageId) });
      if (message) {
        io.to(message.senderId.toString()).emit('message_read', {
          messageId,
          userId,
        });
      }
    } catch (error) {
      console.error('Error marking message as read:', error);
    }
  });

  // Typing indicators go to everyone in the conversation except the sender.
  socket.on('typing_start', (data) => {
    const { conversationId } = data || {};
    if (conversationId) {
      socket.to(`conversation:${conversationId}`).emit('user_typing', {
        conversationId,
        userId,
        isTyping: true,
      });
    }
  });

  socket.on('typing_stop', (data) => {
    const { conversationId } = data || {};
    if (conversationId) {
      socket.to(`conversation:${conversationId}`).emit('user_typing', {
        conversationId,
        userId,
        isTyping: false,
      });
    }
  });

  // Video/voice calls
  socket.on('call_user', (data) => {
    const { to, callType, offer } = data || {};
    const targetSocketId = to && onlineUsers.get(to);

    if (targetSocketId) {
      io.to(targetSocketId).emit('incoming_call', {
        from: userId,
        callType,
        offer,
      });
    } else {
      socket.emit('call_rejected', { reason: 'User is offline' });
    }
  });

  socket.on('answer_call', (data) => {
    const { to, answer } = data || {};
    const targetSocketId = to && onlineUsers.get(to);

    if (targetSocketId) {
      io.to(targetSocketId).emit('call_answered', { from: userId, answer });
    }
  });

  socket.on('reject_call', (data) => {
    const { to } = data || {};
    const targetSocketId = to && onlineUsers.get(to);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call_rejected', { from: userId });
    }
  });

  socket.on('end_call', (data) => {
    const { to } = data || {};
    const targetSocketId = to && onlineUsers.get(to);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call_ended', { from: userId });
    }
  });

    socket.on('ice_candidate', (data) => {
    const { to, candidate } = data || {};
    const targetSocketId = to && onlineUsers.get(to);

    if (targetSocketId) {
      io.to(targetSocketId).emit('ice_candidate', { from: userId, candidate });
    }
  });

  // ICE restart / renegotiation for long calls when the network path changes.
  socket.on('renegotiate_offer', (data) => {
    const { to, offer } = data || {};
    const targetSocketId = to && onlineUsers.get(to);

    if (targetSocketId) {
      io.to(targetSocketId).emit('renegotiate_offer', { from: userId, offer });
    }
  });

  socket.on('renegotiate_answer', (data) => {
    const { to, answer } = data || {};
    const targetSocketId = to && onlineUsers.get(to);

    if (targetSocketId) {
      io.to(targetSocketId).emit('renegotiate_answer', { from: userId, answer });
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', userId);

    if (onlineUsers.get(userId) === socket.id) {
      onlineUsers.delete(userId);
    }

    if (db) {
      db.collection('users')
        .updateOne({ _id: new ObjectId(userId) }, { $set: { isOnline: false, lastSeen: new Date() } })
        .catch((error) => console.error('Error updating offline status:', error));
    }

    socket.broadcast.emit('user_offline', userId);
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Socket.io server running on port ${PORT}`);
});
