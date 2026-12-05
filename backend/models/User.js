// User account + personalization settings
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, index: true },
  password: { type: String, required: true },              // stored as a bcrypt hash, never plain text
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  settings: {                                              // user personalization (feature 6)
    botName: { type: String, default: 'Assistant' },
    theme: { type: String, enum: ['light', 'dark'], default: 'light' },
  },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
