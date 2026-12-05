// Admin analytics (feature 7)
const router = require('express').Router();
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { requireAuth, requireAdmin } = require('../middleware/auth');

// GET /api/admin/stats -> totals, feedback counts, messages per day, and recent users
router.get('/stats', requireAuth, requireAdmin, async (req, res) => {
  const since = new Date(Date.now() - 7 * 864e5); // 7 days ago
  const [users, conversations, messages, up, down, perDay, recentUsers] = await Promise.all([
    User.countDocuments(),
    Conversation.countDocuments(),
    Message.countDocuments(),
    Message.countDocuments({ rating: 1 }),
    Message.countDocuments({ rating: -1 }),
    Message.aggregate([                                     // group messages by day
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    User.find().sort({ createdAt: -1 }).limit(10).select('name email role createdAt'),
  ]);
  res.json({ users, conversations, messages, up, down, perDay, recentUsers });
});

module.exports = router;
