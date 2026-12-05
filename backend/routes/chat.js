// REST endpoints for chat history and message ratings
const router = require('express').Router();
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth); // every route below needs a logged-in user

// GET /api/chat/conversations -> list my conversations, newest first
router.get('/conversations', async (req, res) => {
  res.json(await Conversation.find({ user: req.user._id }).sort({ updatedAt: -1 }));
});

// GET /api/chat/conversations/:id/messages -> messages of one conversation
router.get('/conversations/:id/messages', async (req, res) => {
  const convo = await Conversation.findOne({ _id: req.params.id, user: req.user._id }); // ownership check
  if (!convo) return res.status(404).json({ error: 'Not found' });
  res.json(await Message.find({ conversation: convo._id }).sort({ createdAt: 1 }));
});

// DELETE /api/chat/conversations/:id
router.delete('/conversations/:id', async (req, res) => {
  const convo = await Conversation.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (convo) await Message.deleteMany({ conversation: convo._id });
  res.json({ ok: true });
});

// PATCH /api/chat/messages/:id/rating  body: { rating: 1 | -1 | 0 }
router.patch('/messages/:id/rating', async (req, res) => {
  const msg = await Message.findById(req.params.id).populate('conversation');
  if (!msg || String(msg.conversation.user) !== String(req.user._id)) return res.status(404).json({ error: 'Not found' });
  msg.rating = [-1, 0, 1].includes(req.body.rating) ? req.body.rating : 0;
  await msg.save();
  res.json(msg);
});

module.exports = router;
