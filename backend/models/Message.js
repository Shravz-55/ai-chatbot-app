// A single message inside a conversation (from the user or the AI)
const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  rating: { type: Number, enum: [-1, 0, 1], default: 0 },   // 1 = thumbs up, -1 = thumbs down
}, { timestamps: true });

module.exports = mongoose.model('Message', messageSchema);
