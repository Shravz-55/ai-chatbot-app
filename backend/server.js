// Entry point: sets up Express (REST API), Socket.io (real-time chat) and MongoDB
require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const User = require('./models/User');
const Conversation = require('./models/Conversation');
const Message = require('./models/Message');
// Import the streaming AI function
const { streamAIReply } = require('./services/ai');

process.on('unhandledRejection', (e) => console.error('Unhandled:', e));
const app = express();
const server = http.createServer(app);
const FRONTEND = process.env.FRONTEND_URL || 'http://localhost:3000';

// ---- Middleware ----
app.use(cors({ origin: FRONTEND }));          // only allow our frontend (CORS security)
app.use(express.json({ limit: '10kb' }));     // parse JSON bodies, cap their size
app.use('/api', rateLimit({ windowMs: 60_000, max: 100 })); // max 100 requests/min per IP

// ---- REST routes ----
app.use('/api/auth', require('./routes/auth'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/admin', require('./routes/admin'));
app.get('/', (req, res) => res.send('Chatbot API is running'));

// ---- Socket.io (real-time) ----
const io = new Server(server, { cors: { origin: FRONTEND } });

// Authenticate each socket connection with the JWT the browser sends
io.use(async (socket, next) => {
  try {
    const { id } = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET);
    socket.user = await User.findById(id);
    socket.user ? next() : next(new Error('auth'));
  } catch { next(new Error('auth')); }
});

io.on('connection', (socket) => {
  let lastSent = 0; // used for a simple per-connection cooldown (anti-spam)

  // Browser emits "chat:send" with { conversationId?, text, category }
  socket.on('chat:send', async ({ conversationId, text, category }) => {
    try {
      if (!text || !text.trim() || text.length > 2000) return;

      if (Date.now() - lastSent < 800) {
        return socket.emit('chat:error', 'Slow down a little 🙂');
      }

      lastSent = Date.now();

      // Find the existing conversation or create a new one.
      let convo = conversationId &&
        await Conversation.findOne({
          _id: conversationId,
          user: socket.user._id,
        });

      if (!convo) {
        convo = await Conversation.create({
          user: socket.user._id,
          title: text.slice(0, 40),
          category: category || 'casual',
        });
      }

      // Save the user's message in MongoDB.
      await Message.create({
        conversation: convo._id,
        role: 'user',
        content: text,
      });

      // Load the conversation history for the AI.
      const past = await Message.find({
        conversation: convo._id,
      }).sort({ createdAt: 1 });

      const history = past.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      // Tell the frontend that streaming is starting.
      socket.emit('chat:stream:start', {
        conversationId: convo._id,
      });

      // Collect the complete response while sending each chunk.
      let fullReply = '';

      await streamAIReply(
        history,
        convo.category,
        socket.user.settings.botName,
        (token) => {
          fullReply += token;

          // Send each generated chunk to the frontend.
          socket.emit('chat:stream:chunk', {
            conversationId: convo._id,
            token,
          });
        }
      );

      // Save the completed AI response in MongoDB.
      const saved = await Message.create({
        conversation: convo._id,
        role: 'assistant',
        content: fullReply,
      });

      convo.updatedAt = new Date();
      await convo.save();

      // Notify the frontend that streaming is complete.
      socket.emit('chat:reply', {
        conversationId: convo._id,
        message: saved,
      });

    } catch (err) {
      console.error('Streaming error:', err.message);

      socket.emit(
        'chat:error',
        'The AI could not answer right now. Please try again.'
      );
    }
  });
});

// ---- Start ----
connectDB()
  .then(() => server.listen(process.env.PORT || 5000, () => console.log(`🚀 API on port ${process.env.PORT || 5000}`)))
  .catch((e) => { console.error('❌ Could not connect to MongoDB:', e.message); process.exit(1); });
