// Connects to MongoDB using the URI from .env
const mongoose = require('mongoose');

module.exports = async function connectDB() {
  await mongoose.connect(process.env.MONGO_URI); // throws if MongoDB isn't reachable
  console.log('✅ MongoDB connected');
};
