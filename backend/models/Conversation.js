// One chat thread belonging to a user
const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, default: 'New chat' },
  category: { type: String, enum: ['casual', 'professional', 'creative'], default: 'casual' },
}, { timestamps: true });

module.exports = mongoose.model('Conversation', conversationSchema);
